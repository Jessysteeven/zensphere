'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { signaling } from '@/lib/signaling';

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
};

interface PeerState {
  pc: RTCPeerConnection;
  remoteReady: boolean;
  queue: RTCIceCandidateInit[];
}

interface UseWebRtcOptions {
  callId: string;
  /** Email of the current user. */
  myEmail: string;
  /** All participants including self — a peer connection is built to each other member. */
  participants: string[];
  /** Local media stream attached to every peer connection. */
  localStream: MediaStream | null;
  /** Called with (peerEmail, stream) when a remote track arrives. */
  onRemoteStream: (email: string, stream: MediaStream) => void;
  /** 1:1 calls keep explicit caller/callee roles; group mesh uses email-sort tiebreak. */
  role: 'caller' | 'callee';
}

type ConnectionState = 'idle' | 'connecting' | 'connected' | 'failed' | 'ended';

export function useWebRTC({
  callId,
  myEmail,
  participants,
  localStream,
  onRemoteStream,
  role,
}: UseWebRtcOptions) {
  const peersRef = useRef<Map<string, PeerState>>(new Map());
  const localStreamRef = useRef(localStream);
  localStreamRef.current = localStream;
  const onRemoteStreamRef = useRef(onRemoteStream);
  onRemoteStreamRef.current = onRemoteStream;
  /** Peers we already sent an offer to (avoid glare / duplicate offers). */
  const offeredRef = useRef<Set<string>>(new Set());
  const [connectionState, setConnectionState] = useState<ConnectionState>('idle');

  const peerEmails = participants.filter((p) => p !== myEmail);
  const peerEmailsRef = useRef(peerEmails);
  peerEmailsRef.current = peerEmails;
  const myEmailRef = useRef(myEmail);
  myEmailRef.current = myEmail;

  const flushQueue = useCallback(async (email: string) => {
    const peer = peersRef.current.get(email);
    if (!peer || !peer.remoteReady) return;
    const queue = peer.queue;
    peer.queue = [];
    for (const candidate of queue) {
      try {
        await peer.pc.addIceCandidate(candidate);
      } catch (err) {
        console.error('[webrtc] addIceCandidate failed:', err);
      }
    }
  }, []);

  const ensurePeer = useCallback((email: string): PeerState => {
    const existing = peersRef.current.get(email);
    if (existing) return existing;

    const pc = new RTCPeerConnection(ICE_SERVERS);
    localStreamRef.current?.getTracks().forEach((track) => {
      pc.addTrack(track, localStreamRef.current!);
    });
    const state: PeerState = { pc, remoteReady: false, queue: [] };
    peersRef.current.set(email, state);
    setConnectionState('connecting');

    pc.addEventListener('connectionstatechange', () => {
      if (pc.connectionState === 'connected') {
        setConnectionState('connected');
      } else if (pc.connectionState === 'failed') {
        setConnectionState('failed');
      }
    });

    pc.addEventListener('icecandidate', (ev) => {
      if (ev.candidate) {
        signaling.iceCandidate(
          callId,
          {
            candidate: ev.candidate.candidate,
            sdpMid: ev.candidate.sdpMid,
            sdpMLineIndex: ev.candidate.sdpMLineIndex,
            usernameFragment: ev.candidate.usernameFragment,
          },
          email,
        );
      }
    });

    pc.addEventListener('track', (ev) => {
      const stream = ev.streams[0] ?? new MediaStream([ev.track]);
      onRemoteStreamRef.current(email, stream);
    });

    return state;
  }, [callId]);

  const closeAll = useCallback(() => {
    for (const state of peersRef.current.values()) {
      try {
        state.pc.close();
      } catch {
        /* already closed */
      }
    }
    peersRef.current.clear();
  }, []);

  // Role-independent: answer offers, apply answers, buffer/apply ICE, teardown.
  useEffect(() => {
    const unsubscribe = signaling.on(async (msg) => {
      if (!('callId' in msg) || msg.callId !== callId) return;

      if (msg.type === 'call:offer') {
        const peer = ensurePeer(msg.fromEmail);
        await peer.pc.setRemoteDescription({ type: 'offer', sdp: msg.sdp.sdp });
        peer.remoteReady = true;
        await flushQueue(msg.fromEmail);
        const answer = await peer.pc.createAnswer();
        await peer.pc.setLocalDescription(answer);
        signaling.answer(callId, { type: 'answer', sdp: peer.pc.localDescription?.sdp }, msg.fromEmail);
      } else if (msg.type === 'call:answer') {
        const peer = peersRef.current.get(msg.fromEmail);
        if (!peer) return;
        await peer.pc.setRemoteDescription({ type: 'answer', sdp: msg.sdp.sdp });
        peer.remoteReady = true;
        await flushQueue(msg.fromEmail);
      } else if (msg.type === 'call:ice-candidate') {
        if (!peerEmailsRef.current.includes(msg.fromEmail)) return;
        const peer = ensurePeer(msg.fromEmail);
        if (!peer.remoteReady) {
          peer.queue.push(msg.candidate);
          return;
        }
        try {
          await peer.pc.addIceCandidate(msg.candidate);
        } catch (err) {
          console.error('[webrtc] addIceCandidate failed:', err);
        }
      } else if (msg.type === 'call:ended') {
        closeAll();
        setConnectionState('ended');
      }
    });

    return unsubscribe;
  }, [callId, ensurePeer, flushQueue, closeAll]);

  // Originator triggers: 1:1 caller always offers; group mesh offers to
  // peers where the email sorts lower (avoids double-offer collisions).
  useEffect(() => {
    const unsubscribe = signaling.on((msg) => {
      if (!('callId' in msg) || msg.callId !== callId) return;

      const start = async (offerAll: boolean) => {
        for (const peerEmail of peerEmailsRef.current) {
          if (!offerAll && myEmailRef.current >= peerEmail) continue;
          if (offeredRef.current.has(peerEmail)) continue;
          const peer = ensurePeer(peerEmail);
          offeredRef.current.add(peerEmail);
          const offer = await peer.pc.createOffer();
          await peer.pc.setLocalDescription(offer);
          signaling.offer(callId, { type: 'offer', sdp: peer.pc.localDescription?.sdp }, peerEmail);
        }
      };

      if (msg.type === 'call:accepted' && role === 'caller') {
        void start(true);
      } else if (msg.type === 'group-call:started') {
        void start(false);
      }
    });

    return unsubscribe;
  }, [callId, role, ensurePeer]);

  // Group mesh: retry tiebreak offers on a timer. The server broadcasts
  // group-call:started to everyone at once, which can beat the newly mounted
  // CallHost of the last acceptor — without retries that participant never
  // sends offers and stays disconnected.
  useEffect(() => {
    if (participants.length <= 2) return;
    const attempts = [1200, 3200, 6000];
    let timer: ReturnType<typeof setTimeout>;
    const fire = (index: number) => {
      for (const peerEmail of peerEmailsRef.current) {
        if (myEmailRef.current >= peerEmail) continue;
        if (offeredRef.current.has(peerEmail)) continue;
        const peer = peersRef.current.get(peerEmail);
        if (peer?.remoteReady) continue;
        void (async () => {
          const p = ensurePeer(peerEmail);
          offeredRef.current.add(peerEmail);
          const offer = await p.pc.createOffer();
          await p.pc.setLocalDescription(offer);
          signaling.offer(callId, { type: 'offer', sdp: p.pc.localDescription?.sdp }, peerEmail);
        })();
      }
      if (index < attempts.length - 1) {
        timer = setTimeout(() => fire(index + 1), attempts[index]);
      }
    };
    timer = setTimeout(() => fire(0), attempts[0]);
    return () => clearTimeout(timer);
  }, [callId, participants.length, ensurePeer]);

  // Cleanup on unmount.
  useEffect(() => {
    return () => {
      closeAll();
    };
  }, [closeAll]);

  const hangUp = useCallback(() => {
    closeAll();
    setConnectionState('ended');
  }, [closeAll]);

  return {
    connectionState,
    hangUp,
  };
}