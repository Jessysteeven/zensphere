/**
 * WebSocket signaling client for ZenSphere audio/video calls.
 *
 * A singleton that maintains a single connection to the server's
 * signaling endpoint, authenticates with the stored JWT, auto-reconnects,
 * and exposes a small typed event emitter.
 */

export type CallType = 'audio' | 'video';

interface SdpInit {
  type: 'offer' | 'answer';
  sdp?: string;
}
interface IceCandidateInit {
  candidate?: string;
  sdpMid?: string | null;
  sdpMLineIndex?: number | null;
  usernameFragment?: string | null;
}

/** Chat message payload shape used on the wire (also returned by REST). */
export interface ChatMessagePayload {
  id: string;
  conversationId: string;
  senderEmail: string;
  senderName: string;
  body: string;
  createdAt: string;
}

/** Message payloads the server can push to the client. Parties are identified by email. */
export type ServerMessage =
  | { type: 'users:online'; userIds: string[] }
  | { type: 'call:incoming'; callId: string; callerEmail: string; callType: CallType; isGroup: boolean; hostEmail: string; participants: string[] }
  | { type: 'call:ringing'; callId: string }
  | { type: 'call:accepted'; callId: string; calleeEmail: string }
  | { type: 'call:rejected'; callId: string; callerEmail: string }
  | { type: 'call:cancelled'; callId: string }
  | { type: 'group-call:started'; callId: string; participants: string[]; callType: CallType }
  | { type: 'call:offer'; callId: string; sdp: SdpInit; fromEmail: string }
  | { type: 'call:answer'; callId: string; sdp: SdpInit; fromEmail: string }
  | { type: 'call:ice-candidate'; callId: string; candidate: IceCandidateInit; fromEmail: string }
  | { type: 'call:ended'; callId: string; reason: string }
  | { type: 'call:error'; callId: string; message: string }
  | { type: 'chat:new-message'; conversationId: string; message: ChatMessagePayload }
  | { type: 'chat:typing'; conversationId: string; fromEmail: string };

import { WS_URL } from './config';

type Handler = (msg: ServerMessage) => void;

function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('token');
}

class SignalingClient {
  private ws: WebSocket | null = null;
  private handlers = new Set<Handler>();
  private shouldReconnect = false;
  private reconnectDelay = 1500;
  private onlineUserIds = new Set<string>();
  /** Last received raw message (diagnostics). */
  lastMessage = '';
  /** Count of connections opened (diagnostics). */
  openCount = 0;

  /** WebSocket readyState as a number (diagnostics). */
  get readyState(): number {
    return this.ws?.readyState ?? -1;
  }

  /** True when no token is available — the client should stay disconnected. */
  get isEnabled(): boolean {
    return Boolean(getToken());
  }

  get onlineUsers(): string[] {
    return Array.from(this.onlineUserIds);
  }

  /** True when the given email has a live connection. */
  isOnline(email: string): boolean {
    return this.onlineUserIds.has(email);
  }

  /** Connect if a token is present and we are not already connected. */
  connect(): void {
    if (!this.isEnabled || this.ws?.readyState === WebSocket.OPEN) return;
    this.shouldReconnect = true;
    this.open();
  }

  /** Permanently stop the connection. */
  disconnect(): void {
    this.shouldReconnect = false;
    this.ws?.close();
    this.ws = null;
    this.onlineUserIds.clear();
  }

  private open(): void {
    const token = getToken();
    if (!token) return;

    let ws: WebSocket;
    try {
      ws = new WebSocket(`${WS_URL}/ws/signal?token=${encodeURIComponent(token)}`);
    } catch {
      this.scheduleReconnect();
      return;
    }
    this.ws = ws;
    this.openCount += 1;

    ws.addEventListener('open', () => {
      this.onlineUserIds.clear();
      this.send({ type: 'users:presence' });
    });

    ws.addEventListener('message', (ev) => {
      this.lastMessage = typeof ev.data === 'string' ? ev.data : '';
      let msg: ServerMessage;
      try {
        msg = JSON.parse(ev.data as string) as ServerMessage;
      } catch {
        return;
      }

      if (msg.type === 'users:online') {
        this.onlineUserIds = new Set(msg.userIds);
      }

      for (const handler of this.handlers) {
        try {
          handler(msg);
        } catch (err) {
          console.error('[signaling] handler error:', err);
        }
      }
    });

    ws.addEventListener('close', () => {
      if (this.ws === ws) this.ws = null;
      this.onlineUserIds.clear();
      if (this.shouldReconnect) this.scheduleReconnect();
    });

    ws.addEventListener('error', () => {
      /* close handler owns reconnection */
    });
  }

  private scheduleReconnect(): void {
    setTimeout(() => {
      if (this.shouldReconnect) this.open();
    }, this.reconnectDelay);
  }

  /** Subscribe to server messages. Returns an unsubscribe function. */
  on(handler: Handler): () => void {
    this.handlers.add(handler);
    return () => {
      this.handlers.delete(handler);
    };
  }

  send(msg: unknown): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  // ---- typed helpers ----
  invite(callId: string, targetEmail: string, callType: CallType): void {
    this.send({ type: 'call:invite', callId, targetEmail, callType });
  }
  createGroupCall(callId: string, invitees: string[], callType: CallType): void {
    this.send({ type: 'group-call:create', callId, invitees, callType });
  }
  accept(callId: string): void {
    this.send({ type: 'call:accept', callId });
  }
  reject(callId: string): void {
    this.send({ type: 'call:reject', callId });
  }
  cancel(callId: string): void {
    this.send({ type: 'call:cancel', callId });
  }
  end(callId: string): void {
    this.send({ type: 'call:end', callId });
  }
  offer(callId: string, sdp: SdpInit, toEmail?: string): void {
    this.send({ type: 'call:offer', callId, sdp, toEmail: toEmail ?? '' });
  }
  answer(callId: string, sdp: SdpInit, toEmail?: string): void {
    this.send({ type: 'call:answer', callId, sdp, toEmail: toEmail ?? '' });
  }
  iceCandidate(callId: string, candidate: IceCandidateInit, toEmail?: string): void {
    this.send({ type: 'call:ice-candidate', callId, candidate, toEmail: toEmail ?? '' });
  }
  sendTyping(conversationId: string): void {
    this.send({ type: 'chat:typing', conversationId });
  }
}

export const signaling = new SignalingClient();

/** Small helper for generating unique call ids on the client. */
export function newCallId(): string {
  return `call-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}
