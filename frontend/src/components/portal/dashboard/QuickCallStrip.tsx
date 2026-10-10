'use client';

import { useMemo, useState } from 'react';
import { Phone, Video, Wifi, WifiOff, Users } from 'lucide-react';
import { Avatar } from '@/components/portal/common/Avatar';
import { Card, CardContent } from '@/components/ui/card';
import { useAuthStore } from '@/store/portal/useAuthStore';
import { useCall } from '@/components/portal/call/CallProvider';
import { GroupCallModal } from '@/components/portal/call/GroupCallModal';

/**
 * Compact strip on the dashboard listing online colleagues with
 * one-click audio/video call buttons (self excluded).
 */
export function QuickCallStrip() {
  const users = useAuthStore((s) => s.users);
  const currentUser = useAuthStore((s) => s.currentUser);
  const { isOnline, callUser } = useCall();
  const [groupCallOpen, setGroupCallOpen] = useState(false);

  const onlineColleagues = useMemo(
    () =>
      users.filter(
        (u) => u.email !== currentUser?.email && isOnline(u.email),
      ),
    [users, currentUser, isOnline],
  );

  return (
    <Card className="border-slate-200 shadow-sm">
      <CardContent className="p-4">
        <div className="mb-3 flex items-center gap-2">
          {onlineColleagues.length > 0 ? (
            <>
              <Wifi className="size-4 text-emerald-500" />
              <p className="text-sm font-semibold text-slate-800">
                Live Colleagues{' '}
                <span className="ml-1 text-xs font-normal text-slate-400">
                  {onlineColleagues.length} online
                </span>
              </p>
            </>
          ) : (
            <>
              <WifiOff className="size-4 text-slate-400" />
              <p className="text-sm font-medium text-slate-500">
                No colleagues online right now
              </p>
            </>
          )}
          <span className="flex-1" />
          <button
            type="button"
            onClick={() => setGroupCallOpen(true)}
            disabled={onlineColleagues.length === 0}
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-indigo-300 hover:text-indigo-600 disabled:cursor-not-allowed disabled:opacity-40"
            title="Start a group call"
          >
            <Users className="size-3.5" /> Group call
          </button>
        </div>

        {onlineColleagues.length > 0 && (
          <div className="flex flex-wrap gap-3">
            {onlineColleagues.map((colleague) => {
              const name = `${colleague.firstName} ${colleague.lastName}`;
              return (
                <div
                  key={colleague.id}
                  className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2 transition-colors hover:border-indigo-200 hover:bg-indigo-50/40"
                >
                  <div className="relative">
                    <Avatar name={name} color={colleague.avatarColor} src={colleague.avatarImage} className="size-9" />
                    <span className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-white bg-emerald-500" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800">{colleague.firstName}</p>
                    <p className="truncate text-[11px] text-slate-400">{colleague.designation}</p>
                  </div>
                  <div className="ml-1 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void callUser(colleague.email, 'audio')}
                      title={`Audio call ${name}`}
                      aria-label={`Audio call ${name}`}
                      className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-emerald-50 hover:text-emerald-600"
                    >
                      <Phone className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void callUser(colleague.email, 'video')}
                      title={`Video call ${name}`}
                      aria-label={`Video call ${name}`}
                      className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-indigo-50 hover:text-indigo-600"
                    >
                      <Video className="size-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>

      <GroupCallModal open={groupCallOpen} onOpenChange={setGroupCallOpen} />
    </Card>
  );
}