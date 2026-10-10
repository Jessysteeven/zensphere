'use client';

import { useMemo, useState } from 'react';
import { Users, Video, Phone } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Avatar } from '@/components/portal/common/Avatar';
import { useAuthStore } from '@/store/portal/useAuthStore';
import { useCall } from './CallProvider';

interface GroupCallModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function GroupCallModal({ open, onOpenChange }: GroupCallModalProps) {
  const users = useAuthStore((s) => s.users);
  const currentUser = useAuthStore((s) => s.currentUser);
  const { isOnline, callGroup } = useCall();
  const [selected, setSelected] = useState<string[]>([]);

  const onlineColleagues = useMemo(
    () => users.filter((u) => u.email !== currentUser?.email && isOnline(u.email)),
    [users, currentUser, isOnline],
  );

  const toggle = (email: string) => {
    setSelected((cur) =>
      cur.includes(email) ? cur.filter((e) => e !== email) : [...cur, email],
    );
  };

  const start = (callType: 'audio' | 'video') => {
    if (selected.length === 0) return;
    void callGroup(selected, callType);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="size-5 text-indigo-500" /> Start a group call
          </DialogTitle>
          <DialogDescription>
            Pick online colleagues to call. Up to 6 people per call (mesh).
          </DialogDescription>
        </DialogHeader>

        {onlineColleagues.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            No colleagues are online right now.
          </p>
        ) : (
          <div className="max-h-72 space-y-1 overflow-y-auto pr-1">
            {onlineColleagues.map((colleague) => {
              const name = `${colleague.firstName} ${colleague.lastName}`;
              const checked = selected.includes(colleague.email);
              return (
                <button
                  key={colleague.email}
                  type="button"
                  onClick={() => toggle(colleague.email)}
                  className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-left transition-colors ${
                    checked
                      ? 'border-indigo-300 bg-indigo-50'
                      : 'border-slate-100 hover:bg-slate-50'
                  }`}
                >
                  <Avatar name={name} color={colleague.avatarColor} src={colleague.avatarImage} className="size-9" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-800">{name}</p>
                    <p className="truncate text-xs text-slate-400">{colleague.designation}</p>
                  </div>
                  <span
                    className={`flex size-5 items-center justify-center rounded-full border ${
                      checked
                        ? 'border-indigo-600 bg-indigo-600'
                        : 'border-slate-300'
                    }`}
                    aria-hidden
                  >
                    {checked && <span className="size-2 rounded-full bg-white" />}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        <DialogFooter className="gap-2 sm:justify-between">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <div className="flex gap-2">
            <Button
              variant="outline"
              disabled={selected.length === 0}
              onClick={() => start('audio')}
              aria-label="Start group audio call"
            >
              <Phone className="size-4" /> Audio
            </Button>
            <Button
              disabled={selected.length === 0}
              onClick={() => start('video')}
              aria-label="Start group video call"
            >
              <Video className="size-4" /> Video
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}