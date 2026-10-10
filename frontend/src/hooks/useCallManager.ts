'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { newCallId, signaling, type CallType } from '@/lib/signaling';
import { useCurrentUser, useAuthStore } from '@/store/portal/useAuthStore';
import { useSignaling } from './useSignaling';

interface IncomingCall {
  callId: string;
  callerEmail: string;
  callType: CallType;
  isGroup: boolean;
  hostEmail: string;
  participants: string[];
}

export interface ActiveCall {
  callId: string;
  callType: CallType;
  isCaller: boolean;
  startedAt: Date;
  localStream: MediaStream;
  remoteStreams: Record<string, MediaStream>;
  isGroup: boolean;
  participants: string[];
  state: 'ringing' | 'connecting' | 'connected' | 'ended' | 'failed' | 'rejected' | 'offline';
  statusLabel: string;
}

const FACING: MediaTrackConstraints = { width: 1280, height: 720 };

export function useCallManager() {
  const currentUser = useCurrentUser();
  const users = useAuthStore((s) => s.users);
  const { isOnline } = useSignaling();

  const [incoming, setIncoming] = useState<IncomingCall | null>(null);
  const [active, setActive] = useState<ActiveCall | null>(null);

  // Keep the latest values available inside handlers without stale closures.
  const usersRef = useRef(users);
  usersRef.current = users;

  // Mirror `active` in a ref so subscriptions can tear down the current call.
  const activeRef = useRef(active);
  activeRef.current = active;

  const clearActive = useCallback((callId?: string) => {
    if (callId && activeRef.current?.callId !== callId) return;
    activeRef.current?.localStream.getTracks().forEach((t) => t.stop());
    activeRef.current = null;
    setActive(null);
  }, []);

  const userName = useCallback(
    (email: string) => {
      const u = usersRef.current.find((x) => x.email === email);
      return u ? `${u.firstName} ${u.lastName}` : 'Unknown';
    },
    [],
  );

  const userImage = useCallback(
    (email: string) => {
      const u = usersRef.current.find((x) => x.email === email);
      return u?.avatarImage ?? null;
    },
    [],
  );

  // ---- incoming call handling ----
  useEffect(() => {
    const unsubscribe = signaling.on((msg) => {
      if (msg.type === 'call:incoming') {
        setIncoming({
          callId: msg.callId,
          callerEmail: msg.callerEmail,
          callType: msg.callType,
          isGroup: msg.isGroup ?? false,
          hostEmail: msg.hostEmail ?? msg.callerEmail,
          participants: msg.participants ?? [msg.callerEmail],
        });
      } else if (msg.type === 'call:cancelled') {
        setIncoming((cur) => (cur?.callId === msg.callId ? null : cur));
      } else if (msg.type === 'group-call:started') {
        // Everyone on the call transitions to the connecting phase.
        setActive((cur) =>
          cur && cur.callId === msg.callId && cur.state !== 'connected'
            ? { ...cur, state: 'connecting' }
            : cur,
        );
      } else if (msg.type === 'call:ended') {
        setIncoming((cur) => (cur?.callId === msg.callId ? null : cur));
        clearActive(msg.callId);
      } else if (msg.type === 'call:error') {
        // An outgoing call failed (e.g. the callee went offline mid-invite).
        clearActive(msg.callId);
      }
    });
    return unsubscribe;
  }, [clearActive]);

  /** Acquire local media, with an audio-only fallback for blocked cameras. */
  const acquireLocal = useCallback(async (callType: CallType): Promise<MediaStream | null> => {
    const video = callType === 'video';
    try {
      const constraints: MediaStreamConstraints = video
        ? { audio: true, video: FACING }
        : { audio: true };
      return await navigator.mediaDevices.getUserMedia(constraints);
    } catch {
      if (!video) return null;
      try {
        return await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch {
        return null;
      }
    }
  }, []);

  /** Outbound 1:1 call initiation. */
  const callUser = useCallback(
    async (targetEmail: string, callType: CallType) => {
      if (!currentUser || !isOnline(targetEmail)) return;
      if (targetEmail === currentUser.email) return;

      const local = await acquireLocal(callType);
      if (!local) return;

      const callId = newCallId();
      setActive({
        callId,
        callType,
        isCaller: true,
        startedAt: new Date(),
        localStream: local,
        remoteStreams: {},
        isGroup: false,
        participants: [currentUser.email, targetEmail],
        state: 'ringing',
        statusLabel: `Calling ${userName(targetEmail)}…`,
      });
      signaling.invite(callId, targetEmail, callType);
    },
    [currentUser, acquireLocal, isOnline, userName],
  );

  /** Outbound group call (mesh) to a set of online colleagues. */
  const callGroup = useCallback(
    async (targetEmails: string[], callType: CallType) => {
      if (!currentUser) return;
      const invitees = Array.from(new Set(targetEmails)).filter(
        (e) => e !== currentUser.email && isOnline(e),
      );
      if (invitees.length === 0) return;

      const local = await acquireLocal(callType);
      if (!local) return;

      const callId = newCallId();
      const participants = [currentUser.email, ...invitees];
      setActive({
        callId,
        callType,
        isCaller: true,
        startedAt: new Date(),
        localStream: local,
        remoteStreams: {},
        isGroup: true,
        participants,
        state: 'ringing',
        statusLabel: `Calling ${invitees.length} ${invitees.length === 1 ? 'person' : 'people'}…`,
      });
      signaling.createGroupCall(callId, invitees, callType);
    },
    [currentUser, acquireLocal, isOnline],
  );

  /** Callee accepts the incoming call. */
  const acceptCall = useCallback(async () => {
    if (!incoming) return;
    const { callId, callerEmail, callType, isGroup, participants } = incoming;

    const local = await acquireLocal(callType);
    if (!local) {
      signaling.reject(callId);
      setIncoming(null);
      return;
    }

    signaling.accept(callId);
    setIncoming(null);
    const peers = participants.filter((p) => p !== callerEmail);
    setActive({
      callId,
      callType,
      isCaller: false,
      startedAt: new Date(),
      localStream: local,
      remoteStreams: {},
      isGroup,
      participants,
      state: 'connecting',
      statusLabel: isGroup
        ? `Joining group call with ${peers.map((p) => userName(p)).join(', ')}…`
        : `Connecting with ${userName(callerEmail)}…`,
    });
  }, [incoming, acquireLocal, userName]);

  const rejectCall = useCallback(() => {
    if (!incoming) return;
    signaling.reject(incoming.callId);
    setIncoming(null);
  }, [incoming]);

  const cancelCall = useCallback(() => {
    if (!active) return;
    signaling.cancel(active.callId);
    clearActive();
  }, [active, clearActive]);

  const hangUp = useCallback(() => {
    if (!active) return;
    signaling.end(active.callId);
    clearActive();
  }, [active, clearActive]);

  // ---- per-peer remote media wiring for the active call ----
  const setRemoteStream = useCallback((email: string, stream: MediaStream) => {
    setActive((cur) =>
      cur
        ? { ...cur, remoteStreams: { ...cur.remoteStreams, [email]: stream } }
        : cur,
    );
  }, []);

  // Derive the caller/callee role for 1:1 calls (group mesh uses email-sort tiebreak).
  const webRtcRole: 'caller' | 'callee' | null = active
    ? active.isCaller
      ? 'caller'
      : 'callee'
    : null;

  return {
    incoming,
    active,
    incomingCallerName: incoming ? userName(incoming.callerEmail) : null,
    incomingHostName: incoming ? userName(incoming.hostEmail) : null,
    incomingCallerImage: incoming ? userImage(incoming.callerEmail) : null,
    activePeerName: active && !active.isGroup ? userName(active.participants.find((p) => p !== currentUser?.email) ?? '') : null,
    activePeerImage: active && !active.isGroup ? userImage(active.participants.find((p) => p !== currentUser?.email) ?? '') : null,
    nameFor: userName,
    imageFor: userImage,
    isOnline,
    callUser,
    callGroup,
    acceptCall,
    rejectCall,
    cancelCall,
    hangUp,
    setRemoteStream,
    webRtcRole,
  };
}