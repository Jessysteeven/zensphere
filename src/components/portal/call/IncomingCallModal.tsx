'use client';

import { useEffect, useState } from 'react';
import { Phone, PhoneOff, Users, Video } from 'lucide-react';
import { Avatar } from '@/components/portal/common/Avatar';
import type { CallType } from '@/lib/signaling';

interface IncomingCallModalProps {
  callerName: string;
  callerImage: string | null;
  hostName: string | null;
  callType: CallType;
  isGroup: boolean;
  participantNames: string[];
  onAccept: () => void;
  onReject: () => void;
}

/** Auto-miss timeout (ms) before the modal is treated as declined. */
const AUTO_END_MS = 30_000;

export function IncomingCallModal({
  callerName,
  callerImage,
  hostName,
  callType,
  isGroup,
  participantNames,
  onAccept,
  onReject,
}: IncomingCallModalProps) {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (seconds >= AUTO_END_MS / 1000) {
      onReject();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seconds]);

  const isVideo = callType === 'video';
  const heading = isGroup ? `Incoming group ${isVideo ? 'video' : 'audio'} call…` : `Incoming ${isVideo ? 'video' : 'audio'} call…`;
  const via = isGroup ? (hostName ?? callerName) : callerName;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm">
      <div className="w-full max-w-sm overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex flex-col items-center gap-3 px-6 pb-6 pt-8 text-center">
          <div className="relative">
            <Avatar name={via} src={callerImage ?? undefined} className="size-16" textClassName="text-xl" />
            <span className="absolute -bottom-1 -right-1 flex size-6 items-center justify-center rounded-full bg-indigo-600 text-white ring-2 ring-white">
              {isVideo ? <Video className="size-3.5" /> : <Phone className="size-3.5" />}
            </span>
          </div>

          <div>
            <p className="text-lg font-semibold text-slate-900">{isGroup ? via : callerName}</p>
            <p className="text-sm text-slate-500">{heading}</p>
            {isGroup && (
              <p className="mt-1 flex items-center justify-center gap-1 text-xs text-slate-400">
                <Users className="size-3.5" /> {participantNames.length} participants
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-center gap-8 border-t border-slate-100 px-6 py-5">
          <button
            type="button"
            onClick={onReject}
            className="flex flex-col items-center gap-1.5 text-rose-500 transition-transform hover:scale-105"
            aria-label="Decline call"
          >
            <span className="flex size-14 items-center justify-center rounded-full bg-rose-500 text-white shadow-lg shadow-rose-500/30">
              <PhoneOff className="size-6" />
            </span>
            <span className="text-xs font-medium">Decline</span>
          </button>

          <button
            type="button"
            onClick={onAccept}
            className="flex flex-col items-center gap-1.5 text-emerald-500 transition-transform hover:scale-105"
            aria-label="Accept call"
          >
            <span className="flex size-14 items-center justify-center rounded-full bg-emerald-500 text-white shadow-lg shadow-emerald-500/30">
              <Phone className="size-6" />
            </span>
            <span className="text-xs font-medium">Accept</span>
          </button>
        </div>
      </div>
    </div>
  );
}