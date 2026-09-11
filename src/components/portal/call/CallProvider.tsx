'use client';

import { createContext, useContext, type ReactNode } from 'react';
import { useCallManager, type ActiveCall } from '@/hooks/useCallManager';
import type { CallType } from '@/lib/signaling';
import { IncomingCallModal } from './IncomingCallModal';
import { CallHost } from './CallHost';

interface CallContextValue {
  isOnline: (email: string) => boolean;
  callUser: (targetEmail: string, callType: CallType) => Promise<void>;
  callGroup: (targetEmails: string[], callType: CallType) => Promise<void>;
  activeCall: ActiveCall | null;
  onRemoteStream: (email: string, stream: MediaStream) => void;
  nameFor: (email: string) => string;
}

const CallContext = createContext<CallContextValue | null>(null);

export function CallProvider({ children }: { children: ReactNode }) {
  const {
    incoming,
    active,
    incomingCallerName,
    incomingHostName,
    activePeerName,
    nameFor,
    isOnline,
    callUser,
    callGroup,
    acceptCall,
    rejectCall,
    hangUp,
    setRemoteStream,
    webRtcRole,
  } = useCallManager();

  const value: CallContextValue = {
    isOnline,
    callUser,
    callGroup,
    activeCall: active,
    onRemoteStream: setRemoteStream,
    nameFor,
  };

  return (
    <CallContext.Provider value={value}>
      {children}

      {incoming && incomingCallerName && (
        <IncomingCallModal
          callerName={incomingCallerName}
          hostName={incomingHostName}
          callType={incoming.callType}
          isGroup={incoming.isGroup}
          participantNames={incoming.participants.map(nameFor)}
          onAccept={acceptCall}
          onReject={rejectCall}
        />
      )}

      {active && (active.isGroup || activePeerName) && webRtcRole && (
        <CallHost
          active={active}
          peerName={activePeerName}
          webRtcRole={webRtcRole}
          onRemoteStream={setRemoteStream}
          onHangUp={hangUp}
          nameFor={nameFor}
        />
      )}
    </CallContext.Provider>
  );
}

export function useCall(): CallContextValue {
  const ctx = useContext(CallContext);
  if (!ctx) {
    throw new Error('useCall must be used within a <CallProvider>.');
  }
  return ctx;
}