'use client';

import { useCallback } from 'react';
import { useWebRTC } from '@/hooks/useWebRTC';
import { useCurrentUser } from '@/store/portal/useAuthStore';
import type { ActiveCall } from '@/hooks/useCallManager';
import { CallScreen } from './CallScreen';

interface CallHostProps {
  active: ActiveCall;
  peerName: string | null;
  peerImage: string | null;
  webRtcRole: 'caller' | 'callee';
  onRemoteStream: (email: string, stream: MediaStream) => void;
  onHangUp: () => void;
  nameFor: (email: string) => string;
  imageFor: (email: string) => string | null;
}

/**
 * Hosts the live (mesh) WebRTC peer connections for the currently active
 * call and renders the full-screen CallScreen. Mounted only while a call is
 * active so the underlying hooks are always called unconditionally.
 */
export function CallHost({
  active,
  peerName,
  peerImage,
  webRtcRole,
  onRemoteStream,
  onHangUp,
  nameFor,
  imageFor,
}: CallHostProps) {
  const currentUser = useCurrentUser();
  const myEmail = currentUser?.email ?? '';

  const handleRemoteStream = useCallback(
    (email: string, stream: MediaStream) => onRemoteStream(email, stream),
    [onRemoteStream],
  );

  useWebRTC({
    callId: active.callId,
    myEmail,
    participants: active.participants,
    localStream: active.localStream,
    onRemoteStream: handleRemoteStream,
    role: webRtcRole,
  });

  return (
    <CallScreen
      call={active}
      myEmail={myEmail}
      peerName={peerName}
      peerImage={peerImage}
      nameFor={nameFor}
      imageFor={imageFor}
      onHangUp={onHangUp}
    />
  );
}