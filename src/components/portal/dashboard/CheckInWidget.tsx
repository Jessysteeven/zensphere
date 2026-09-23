'use client';

import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  Clock3,
  DoorOpen,
  LogIn,
  LogOut,
  MapPin,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { dstr, pad } from '@/lib/portal';
import type { WorkMode } from '@/lib/portal';
import { fetchWithAuth } from '@/lib/api';
import { useAttendanceStore } from '@/store/portal/useAttendanceStore';
import { Card, CardContent } from '@/components/ui/card';
import { FacialAttendanceModal } from './FacialAttendanceModal';

const WORK_MODES: WorkMode[] = ['Office', 'WFH', 'Remote', 'Field'];

/** "YYYY-MM-DD" for a date in the company timezone (Asia/Kolkata). */
function istDstr(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
  return parts;
}

function formatClock(date: Date) {
  let hours = date.getHours();
  const minutes = pad(date.getMinutes());
  const seconds = pad(date.getSeconds());
  const period = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return { hms: `${pad(hours)}:${minutes}:${seconds}`, period };
}

export function CheckInWidget() {
  const logs = useAttendanceStore((s) => s.logs);
  const checkIn = useAttendanceStore((s) => s.checkIn);
  const checkOut = useAttendanceStore((s) => s.checkOut);
  const setWorkMode = useAttendanceStore((s) => s.setWorkMode);
  const syncToday = useAttendanceStore((s) => s.syncTodayFromServer);

  const [now, setNow] = useState(() => new Date());
  const [facialOpen, setFacialOpen] = useState(false);
  const [facialAction, setFacialAction] = useState<'CHECK_IN' | 'CHECK_OUT'>('CHECK_IN');

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  async function refreshToday() {
    try {
      const res = await fetchWithAuth<{
        record: {
          checkIn?: string | null;
          checkOut?: string | null;
          activeSince?: string | null;
          workedSeconds?: number | null;
          durationMinutes?: number | null;
        } | null;
      }>('/attendance/today');
      if (res.record) {
        const activeSince =
          res.record.activeSince &&
          istDstr(new Date(res.record.activeSince)) === istDstr(new Date())
            ? res.record.activeSince
            : null;
        syncToday({
          checkIn: res.record.checkIn ?? null,
          checkOut: res.record.checkOut ?? null,
          activeSince,
          workedSeconds: res.record.workedSeconds ?? 0,
          durationMinutes: res.record.durationMinutes ?? 0,
        });
      } else {
        syncToday(null);
      }
    } catch {
      // Keep the local mock state when the API is unreachable.
    }
  }

  useEffect(() => {
    void refreshToday();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncToday]);

  const todayStr = dstr(now);
  const todayLog = logs.find((l) => l.userId === 'EMP0042' && l.date === todayStr) ?? null;

  const active = Boolean(todayLog?.activeSince);
  const everCheckedIn = Boolean(todayLog?.checkIn);
  const workedBaseSeconds = todayLog?.workedSeconds ?? 0;

  const elapsed = useMemo(() => {
    if (!everCheckedIn) return null;
    let totalSeconds = workedBaseSeconds;
    if (active && todayLog?.activeSinceSeconds != null) {
      totalSeconds += Math.max(
        0,
        now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds() - todayLog.activeSinceSeconds,
      );
    }
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }, [everCheckedIn, active, workedBaseSeconds, todayLog?.activeSinceSeconds, now]);

  const { hms, period } = formatClock(now);

  const statusInfo: { icon: LucideIcon; label: string; tone: string } = active
    ? { icon: LogIn, label: `Checked in at ${todayLog?.activeSince ?? ''}`, tone: 'text-emerald-700 bg-emerald-50' }
    : todayLog?.checkOut
      ? { icon: LogOut, label: `Checked out at ${todayLog.checkOut}`, tone: 'text-slate-600 bg-slate-100' }
      : { icon: DoorOpen, label: 'Not checked in yet', tone: 'text-amber-700 bg-amber-50' };

  function handlePrimary() {
    setFacialAction(active ? 'CHECK_OUT' : 'CHECK_IN');
    setFacialOpen(true);
  }

  function handleFacialSuccess() {
    if (facialAction === 'CHECK_IN') {
      checkIn();
    } else {
      checkOut();
    }
    void refreshToday();
  }

  return (
    <Card className="overflow-hidden border-slate-200 shadow-sm">
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Clock3 className="size-4 text-indigo-500" /> Attendance
          </h3>
          <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium', statusInfo.tone)}>
            <statusInfo.icon className="size-3.5" />
            {statusInfo.label}
          </span>
        </div>

        {/* Live clock */}
        <div className="mt-5 text-center">
          <p className="font-mono text-4xl font-semibold tabular-nums tracking-tight text-slate-900 md:text-5xl">
            {hms}
            <span className="ml-1.5 align-middle text-lg font-medium text-slate-400">{period}</span>
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
          </p>
        </div>

        {/* Elapsed */}
        <div className="mt-5 rounded-xl border border-slate-100 bg-slate-50 px-4 py-3 text-center">
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">Worked today</p>
          <p className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-slate-800">
            {elapsed ?? '--:--:--'}
          </p>
        </div>

        {/* Work mode */}
        <div className="mt-4 flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <MapPin className="size-3.5 text-slate-400" /> Work mode
          </span>
          <div className="flex gap-1">
            {WORK_MODES.map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  if (!everCheckedIn) {
                    toast.info('Check in first to set your work mode.');
                    return;
                  }
                  setWorkMode(mode);
                }}
                className={cn(
                  'rounded-md px-2 py-1 text-xs font-medium transition-colors',
                  todayLog?.workMode === mode
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-500 hover:bg-slate-100',
                )}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={handlePrimary}
          className={cn(
            'mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white shadow-sm transition-all',
            active ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-600 hover:bg-emerald-700',
          )}
        >
          {active ? (
            <>
              <LogOut className="size-4" /> Check Out
            </>
          ) : (
            <>
              <LogIn className="size-4" /> Check In
            </>
          )}
        </button>

        <p className="mt-3 text-center text-[11px] text-slate-400">
          Shift window: 9:00 AM – 6:00 PM · Grace: 15 min
        </p>
      </CardContent>

      <FacialAttendanceModal
        isOpen={facialOpen}
        onClose={() => setFacialOpen(false)}
        action={facialAction}
        onSuccess={handleFacialSuccess}
      />
    </Card>
  );
}
