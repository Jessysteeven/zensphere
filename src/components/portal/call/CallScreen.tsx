'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Loader2,
  Mic,
  MicOff,
  PhoneOff,
  Video,
  VideoOff,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Avatar } from '@/components/portal/common/Avatar';
import type { CallType } from '@/lib/signaling';
import type { ActiveCall } from '@/hooks/useCallManager';

interface CallScreenProps {
  call: ActiveCall;
  myEmail: string;
  peerName: string | null;
  peerImage: string | null;
  nameFor: (email: string) => string;
  imageFor: (email: string) => string | null;
  onHangUp: () => void;
}

interface RemoteVideoTileProps {
  email: string;
  stream?: MediaStream;
  name: string;
  image?: string | null;
}

function RemoteVideoTile({ email, stream, name, image }: RemoteVideoTileProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (video) {
      video.srcObject = stream ?? null;
      void video.play().catch(() => {});
    }
    return () => {
      if (video) video.srcObject = null;
    };
  }, [stream]);

  return (
    <div className="relative overflow-hidden rounded-xl bg-slate-900">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        className={cn(
          'aspect-video h-full w-full object-cover',
          !stream && 'hidden',
        )}
      />
      {!stream && (
        <div className="flex aspect-video flex-col items-center justify-center gap-2 text-slate-300">
          <Avatar name={name} src={image ?? undefined} className="size-14" textClassName="text-lg" />
          <span className="flex items-center gap-1.5 text-xs">
            <Loader2 className="size-3 animate-spin" />
            Connecting…
          </span>
        </div>
      )}
      <div className="absolute bottom-2 left-2 rounded-md bg-slate-950/60 px-2 py-0.5 text-xs font-medium text-white">
        {name}
      </div>
      {stream && (
        <span className="absolute right-2 top-2 size-2 rounded-full bg-emerald-400 shadow" />
      )}
      {/* keep the key known to TS */}
      <span className="hidden">{email}</span>
    </div>
  );
}

function useElapsed(startedAt: Date): number {
  const [seconds, setSeconds] = useState(() =>
    Math.max(0, Math.floor((Date.now() - startedAt.getTime()) / 1000)),
  );
  useEffect(() => {
    const id = setInterval(() => {
      setSeconds(Math.max(0, Math.floor((Date.now() - startedAt.getTime()) / 1000)));
    }, 1000);
    return () => clearInterval(id);
  }, [startedAt]);
  return seconds;
}

function formatDuration(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function CallScreen({ call, myEmail, peerName, peerImage, nameFor, imageFor, onHangUp }: CallScreenProps) {
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const elapsed = useElapsed(call.startedAt);

  const peers = call.participants.filter((e) => e !== myEmail);
  const isGroup = call.isGroup || peers.length > 1;
  const singlePeer = peers[0] ?? '';

  // Wire the local stream -> video element ref.
  useEffect(() => {
    const video = localVideoRef.current;
    if (video) {
      video.srcObject = call.localStream;
    }
    return () => {
      if (video) video.srcObject = null;
    };
  }, [call.localStream]);

  // Wire the single remote stream (1:1 video) -> video element ref.
  useEffect(() => {
    const video = remoteVideoRef.current;
    if (video) {
      video.srcObject = call.remoteStreams[singlePeer] ?? null;
      void video.play().catch(() => {});
    }
    return () => {
      if (video) video.srcObject = null;
    };
  }, [call.remoteStreams, singlePeer]);

  const toggleMic = () => {
    const next = !micOn;
    setMicOn(next);
    call.localStream.getAudioTracks().forEach((t) => {
      t.enabled = next;
    });
  };

  const toggleCam = () => {
    const next = !camOn;
    setCamOn(next);
    call.localStream.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
  };

  const isVideo = call.callType === 'video';
  const liveCount = peers.filter((p) => call.remoteStreams[p]).length;
  const live = liveCount > 0;

  return (
    <div className="fixed inset-0 z-[70] flex flex-col bg-slate-950">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3">
        <div className="flex items-center gap-2 text-sm text-slate-300">
          <span
            className={cn(
              'size-2.5 rounded-full',
              live ? 'bg-emerald-400' : 'bg-amber-400',
            )}
          />
          {live
            ? isGroup
              ? `${liveCount}/${peers.length} connected`
              : 'Connected'
            : 'Connecting…'}
        </div>
        <div className="text-sm font-medium text-slate-200">
          {isVideo ? 'Video call' : 'Audio call'}
          {isGroup && <span className="ml-1 text-slate-400">· Group</span>}
        </div>
        <div className="font-mono text-sm text-slate-300">{formatDuration(elapsed)}</div>
      </div>

      {/* Body */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden px-4">
        {isVideo && !isGroup ? (
          <>
            {/* Remote video (large) */}
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className={cn(
                'aspect-video max-h-full w-full rounded-xl bg-slate-900 object-cover',
                !call.remoteStreams[singlePeer] && 'hidden',
              )}
            />

            {!call.remoteStreams[singlePeer] && (
              <div className="flex flex-col items-center gap-6 text-slate-300">
                <Avatar name={peerName ?? ''} src={peerImage ?? undefined} className="size-28" textClassName="text-4xl" />
                <div className="flex items-center gap-2 text-sm">
                  <Loader2 className="size-4 animate-spin" />
                  <span>{peerName} is being connected…</span>
                </div>
              </div>
            )}

            {/* Local preview (PiP) */}
            {call.localStream.getVideoTracks().length > 0 && (
              <div className="absolute bottom-4 right-4 overflow-hidden rounded-lg border border-white/20 shadow-xl">
                <video
                  ref={localVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className={cn(
                    'h-40 w-60 -scale-x-100 object-cover sm:h-48 sm:w-72',
                    !camOn && 'opacity-40',
                  )}
                />
                {!camOn && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <VideoOff className="size-6 text-white/70" />
                  </div>
                )}
              </div>
            )}
          </>
        ) : isGroup ? (
          <div className="grid h-full w-full grid-cols-1 content-center gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {peers.map((email) => (
              <RemoteVideoTile
                key={email}
                email={email}
                stream={call.remoteStreams[email]}
                name={nameFor(email)}
                image={imageFor(email)}
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-6 text-slate-200">
            <Avatar name={peerName ?? ''} src={peerImage ?? undefined} className="size-32" textClassName="text-5xl" />
            <div className="text-lg font-medium">{peerName}</div>
            <div className="flex items-center gap-2 text-sm text-slate-400">
              <Loader2 className={cn('size-4', live ? 'hidden' : 'animate-spin')} />
              <span>{live ? 'Call connected' : 'Calling…'}</span>
            </div>
          </div>
        )}

        {/* Shared local preview (also shown above for 1:1 video) */}
        {isGroup && call.localStream.getVideoTracks().length > 0 && (
          <div className="absolute bottom-4 right-4 overflow-hidden rounded-lg border border-white/20 shadow-xl">
            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              className={cn(
                'h-36 w-52 -scale-x-100 object-cover sm:h-40 sm:w-60',
                !camOn && 'opacity-40',
              )}
            />
            {!camOn && (
              <div className="absolute inset-0 flex items-center justify-center">
                <VideoOff className="size-6 text-white/70" />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="flex items-center justify-center gap-5 px-6 py-6">
        <button
          type="button"
          onClick={toggleMic}
          className={cn(
            'flex size-14 items-center justify-center rounded-full transition-transform hover:scale-105',
            micOn ? 'bg-slate-700 text-white' : 'bg-rose-500 text-white',
          )}
          aria-label={micOn ? 'Mute microphone' : 'Unmute microphone'}
        >
          {micOn ? <Mic className="size-6" /> : <MicOff className="size-6" />}
        </button>

        {isVideo && (
          <button
            type="button"
            onClick={toggleCam}
            className={cn(
              'flex size-14 items-center justify-center rounded-full transition-transform hover:scale-105',
              camOn ? 'bg-slate-700 text-white' : 'bg-rose-500 text-white',
            )}
            aria-label={camOn ? 'Turn camera off' : 'Turn camera on'}
          >
            {camOn ? <Video className="size-6" /> : <VideoOff className="size-6" />}
          </button>
        )}

        <button
          type="button"
          onClick={onHangUp}
          className="flex size-16 items-center justify-center rounded-full bg-rose-500 text-white shadow-lg shadow-rose-500/40 transition-transform hover:scale-105"
          aria-label="Hang up"
        >
          <PhoneOff className="size-7" />
        </button>
      </div>
    </div>
  );
}