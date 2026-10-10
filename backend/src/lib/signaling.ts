import http from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { verifyToken } from '../utils/jwt';
import { prisma } from './prisma';
import {
  CHAT_MESSAGE_RELAY,
  CHAT_TYPING_RELAY,
  chatRelay,
  type ChatMessageRelayEvent,
  type ChatTypingRelayEvent,
} from './chatRelay';

export type CallType = 'audio' | 'video';

/** Minimal structural types for WebRTC signaling payloads (Node has no DOM lib). */
export interface SdpInit {
  type: 'offer' | 'answer';
  sdp?: string;
}
export interface IceCandidateInit {
  candidate?: string;
  sdpMid?: string | null;
  sdpMLineIndex?: number | null;
  usernameFragment?: string | null;
}

/**
 * All message types a client may send to the signaling server.
 * Parties are identified by email.
 */
export type ClientMessage =
  | { type: 'users:presence' }
  | { type: 'call:invite'; callId: string; targetEmail: string; callType: CallType }
  | { type: 'group-call:create'; callId: string; invitees: string[]; callType: CallType }
  | { type: 'call:accept'; callId: string }
  | { type: 'call:reject'; callId: string }
  | { type: 'call:cancel'; callId: string }
  | { type: 'call:offer'; callId: string; sdp: SdpInit; toEmail: string }
  | { type: 'call:answer'; callId: string; sdp: SdpInit; toEmail: string }
  | { type: 'call:ice-candidate'; callId: string; candidate: IceCandidateInit; toEmail: string }
  | { type: 'call:end'; callId: string }
  | { type: 'chat:typing'; conversationId: string };

interface SocketWithUser extends WebSocket {
  userEmail?: string;
  isAlive?: boolean;
}

/**
 * State for an in-flight call. Parties are identified by email so they line
 * up with the UI's user directory. Group calls use a mesh of peer connections
 * among `participants`.
 */
interface Call {
  id: string;
  callType: CallType;
  status: 'ringing' | 'connected';
  hostEmail: string;
  participants: string[];
  /** Emails that have accepted (host is implicit; not stored here). */
  accepted: Set<string>;
  startedAt: number;
}

interface CallLogEntry {
  id: string;
  hostEmail: string;
  participants: string[];
  callType: CallType;
  status: 'completed' | 'missed' | 'rejected' | 'cancelled';
  startedAt: number;
  endedAt: number;
  durationMs: number;
}

export function attachSignaling(server: http.Server) {
  const wss = new WebSocketServer({ server, path: '/ws/signal' });

  // userId -> set of live sockets (multi-tab safe: no kicking)
  const sockets = new Map<string, Set<SocketWithUser>>();
  // callId -> call state
  const calls = new Map<string, Call>();
  // in-memory call history (ephemeral — resets on restart)
  const callLog: CallLogEntry[] = [];

  function send(ws: WebSocket | undefined, message: unknown) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(message));
    }
  }

  /** Deliver a message to every live socket of a user (all their tabs). */
  function sendToUser(userId: string, message: unknown) {
    for (const ws of sockets.get(userId) ?? []) send(ws, message);
  }

  function broadcastOnline() {
    const online = Array.from(sockets.keys());
    const payload = { type: 'users:online', userIds: online };
    for (const set of sockets.values()) for (const ws of set) send(ws, payload);
  }

  /** Register a socket under its user; returns false if the user has no sockets yet. */
  function registerSocket(userId: string, ws: SocketWithUser): boolean {
    const set = sockets.get(userId);
    if (set) {
      set.add(ws);
      return false;
    }
    sockets.set(userId, new Set([ws]));
    return true;
  }

  /** Unregister a socket; returns true when the user went fully offline. */
  function unregisterSocket(userId: string, ws: SocketWithUser): boolean {
    const set = sockets.get(userId);
    if (!set) return false;
    set.delete(ws);
    if (set.size > 0) return false;
    sockets.delete(userId);
    return true;
  }

  /** True when a user is a participant in any in-flight call. */
  function isBusy(email: string): boolean {
    for (const c of calls.values()) {
      if (c.participants.includes(email)) return true;
    }
    return false;
  }

  function terminateCall(callId: string, reason: CallLogEntry['status']) {
    const call = calls.get(callId);
    if (!call) return;
    calls.delete(callId);
    const now = Date.now();
    callLog.push({
      id: call.id,
      hostEmail: call.hostEmail,
      participants: call.participants,
      callType: call.callType,
      status: reason,
      startedAt: call.startedAt,
      endedAt: now,
      durationMs: now - call.startedAt,
    });
    for (const party of call.participants) {
      sendToUser(party, { type: 'call:ended', callId, reason });
    }
  }

  // ---- chat relay: REST persistence -> live WebSocket fan-out ----
  const onChatMessage = (event: ChatMessageRelayEvent) => {
    for (const memberEmail of event.memberEmails) {
      sendToUser(memberEmail, {
        type: 'chat:new-message',
        conversationId: event.conversationId,
        message: event.message,
      });
    }
  };
  const onChatTyping = (event: ChatTypingRelayEvent) => {
    for (const memberEmail of event.memberEmails) {
      if (memberEmail === event.fromEmail) continue;
      sendToUser(memberEmail, {
        type: 'chat:typing',
        conversationId: event.conversationId,
        fromEmail: event.fromEmail,
      });
    }
  };
  chatRelay.on(CHAT_MESSAGE_RELAY, onChatMessage);
  chatRelay.on(CHAT_TYPING_RELAY, onChatTyping);

  wss.on('connection', async (rawWs, request) => {
    const ws = rawWs as SocketWithUser;
    ws.isAlive = true;

    const url = new URL(request.url ?? '/', 'http://localhost');
    const token = url.searchParams.get('token');
    let userId: string;
    try {
      if (!token) throw new Error('missing token');
      const payload = verifyToken(token);
      if (!payload?.sub) throw new Error('bad payload');
      userId = payload.sub;
    } catch {
      ws.close(4001, 'Unauthorized');
      return;
    }

    // Resolve the account's email — the identity the UI uses everywhere.
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { email: true },
    });
    if (!user) {
      ws.close(4001, 'Unknown user');
      return;
    }
    const email = user.email;

    ws.userEmail = email;
    registerSocket(email, ws);
    broadcastOnline();

    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('message', (data) => {
      let msg: ClientMessage;
      try {
        msg = JSON.parse(data.toString()) as ClientMessage;
      } catch {
        return;
      }

      if (!msg?.type) return;

      // ---- presence ----
      if (msg.type === 'users:presence') {
        send(ws, { type: 'users:online', userIds: Array.from(sockets.keys()) });
        return;
      }

      // ---- outgoing 1:1 call ----
      if (msg.type === 'call:invite') {
        if (isBusy(email)) {
          send(ws, { type: 'call:error', callId: msg.callId, message: 'You are already in a call.' });
          return;
        }
        const targetSockets = sockets.get(msg.targetEmail);
        if (!targetSockets) {
          // callee is offline — log a missed call
          callLog.push({
            id: msg.callId,
            hostEmail: email,
            participants: [email, msg.targetEmail],
            callType: msg.callType,
            status: 'missed',
            startedAt: Date.now(),
            endedAt: Date.now(),
            durationMs: 0,
          });
          send(ws, { type: 'call:error', callId: msg.callId, message: 'User is offline.' });
          return;
        }
        if (isBusy(msg.targetEmail)) {
          send(ws, { type: 'call:error', callId: msg.callId, message: 'User is in another call.' });
          return;
        }

        calls.set(msg.callId, {
          id: msg.callId,
          callType: msg.callType,
          status: 'ringing',
          hostEmail: email,
          participants: [email, msg.targetEmail],
          accepted: new Set(),
          startedAt: Date.now(),
        });

        sendToUser(msg.targetEmail, {
          type: 'call:incoming',
          callId: msg.callId,
          callerEmail: email,
          callType: msg.callType,
          isGroup: false,
        });
        send(ws, { type: 'call:ringing', callId: msg.callId });
        return;
      }

      // ---- outgoing group call ----
      if (msg.type === 'group-call:create') {
        const invitees = Array.from(new Set(msg.invitees)).filter((i) => i !== email);
        if (invitees.length === 0) {
          send(ws, { type: 'call:error', callId: msg.callId, message: 'Select at least one other person.' });
          return;
        }
        if (isBusy(email)) {
          send(ws, { type: 'call:error', callId: msg.callId, message: 'You are already in a call.' });
          return;
        }
        const offline = invitees.filter((i) => !sockets.has(i));
        if (offline.length > 0) {
          send(ws, { type: 'call:error', callId: msg.callId, message: `Offline: ${offline.join(', ')}` });
          return;
        }
        const busy = invitees.filter(isBusy);
        if (busy.length > 0) {
          send(ws, { type: 'call:error', callId: msg.callId, message: `In another call: ${busy.join(', ')}` });
          return;
        }

        const participants = [email, ...invitees];
        calls.set(msg.callId, {
          id: msg.callId,
          callType: msg.callType,
          status: 'ringing',
          hostEmail: email,
          participants,
          accepted: new Set(),
          startedAt: Date.now(),
        });

        for (const invitee of invitees) {
          sendToUser(invitee, {
            type: 'call:incoming',
            callId: msg.callId,
            callerEmail: email,
            callType: msg.callType,
            isGroup: true,
            hostEmail: email,
            participants,
          });
        }
        send(ws, { type: 'call:ringing', callId: msg.callId });
        return;
      }

      // ---- typing indicator (REST persists messages; this only relays) ----
      if (msg.type === 'chat:typing') {
        void (async () => {
          const members = await prisma.conversationMember.findMany({
            where: { conversationId: msg.conversationId },
            include: { user: { select: { email: true } } },
          });
          const event: ChatTypingRelayEvent = {
            conversationId: msg.conversationId,
            fromEmail: email,
            memberEmails: members.map((m) => m.user.email),
          };
          chatRelay.emit(CHAT_TYPING_RELAY, event);
        })().catch(() => {
          /* typing is best-effort */
        });
        return;
      }

      const call = calls.get(msg.callId);

      // ---- callee response ----
      if (msg.type === 'call:accept') {
        if (!call) return;
        const isGroup = call.participants.length > 2 || call.accepted.size > 0;
        if (isGroup) {
          call.accepted.add(email);
          // The host is ready implicitly; start once every invitee has accepted.
          if (call.accepted.size === call.participants.length - 1) {
            call.status = 'connected';
            call.startedAt = Date.now();
            for (const party of call.participants) {
              sendToUser(party, {
                type: 'group-call:started',
                callId: msg.callId,
                participants: call.participants,
                callType: call.callType,
              });
            }
          }
          return;
        }
        call.status = 'connected';
        call.startedAt = Date.now();
        const calleeEmail = call.participants.find((p) => p !== email) ?? email;
        sendToUser(call.hostEmail, {
          type: 'call:accepted',
          callId: msg.callId,
          calleeEmail,
        });
        return;
      }

      if (msg.type === 'call:reject') {
        if (!call) return;
        const isGroup = call.participants.length > 2;
        if (!isGroup) {
          sendToUser(call.hostEmail, {
            type: 'call:rejected',
            callId: msg.callId,
            callerEmail: email,
          });
        }
        terminateCall(msg.callId, 'rejected');
        return;
      }

      if (msg.type === 'call:cancel') {
        if (!call) return;
        const isGroup = call.participants.length > 2;
        if (!isGroup) {
          sendToUser(call.participants.find((p) => p !== email) ?? '', {
            type: 'call:cancelled',
            callId: msg.callId,
          });
        }
        terminateCall(msg.callId, 'cancelled');
        return;
      }

      // ---- webrtc relay (routed per peer; works for 1:1 and mesh groups) ----
      if (!call || !call.participants.includes(email)) return;
      if (msg.type === 'call:offer' || msg.type === 'call:answer' || msg.type === 'call:ice-candidate') {
        if (!call.participants.includes(msg.toEmail) || msg.toEmail === email) return;
        const relay: Record<string, unknown> = { callId: msg.callId, fromEmail: email };
        if (msg.type === 'call:offer') {
          relay.type = 'call:offer';
          relay.sdp = msg.sdp;
        } else if (msg.type === 'call:answer') {
          relay.type = 'call:answer';
          relay.sdp = msg.sdp;
        } else {
          relay.type = 'call:ice-candidate';
          relay.candidate = msg.candidate;
        }
        sendToUser(msg.toEmail, relay);
        return;
      }
      if (msg.type === 'call:end') {
        terminateCall(msg.callId, call.status === 'connected' ? 'completed' : 'cancelled');
      }
    });

    ws.on('close', () => {
      const wentOffline = unregisterSocket(email, ws);
      if (wentOffline) broadcastOnline();
      // If this user was mid-call, end it.
      for (const call of Array.from(calls.values())) {
        if (call.participants.includes(email)) {
          terminateCall(call.id, call.status === 'connected' ? 'completed' : 'cancelled');
        }
      }
    });

    ws.on('error', () => {
      /* ignore */
    });
  });

  // Heartbeat: drop dead connections.
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients as Set<SocketWithUser>) {
      if (ws.isAlive === false) {
        ws.terminate();
        continue;
      }
      ws.isAlive = false;
      ws.ping();
    }
  }, 30_000);

  wss.on('close', () => {
    clearInterval(heartbeat);
  });

  return {
    close() {
      clearInterval(heartbeat);
      chatRelay.off(CHAT_MESSAGE_RELAY, onChatMessage);
      chatRelay.off(CHAT_TYPING_RELAY, onChatTyping);
      for (const ws of wss.clients) ws.close();
      wss.close();
    },
    getOnlineUserIds: () => Array.from(sockets.keys()),
    getCallLog: () => callLog.slice(),
  };
}
