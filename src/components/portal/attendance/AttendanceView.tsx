'use client';

import { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock3,
  History,
  ScanFace,
  Wrench,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  dstr,
  formatMonthYear,
  isWeekend,
  minutesToLabel,
  pad,
  shortDate,
  to12h,
} from '@/lib/portal';
import type { AttendanceDay } from '@/lib/portal';
import { PageHeader } from '@/components/portal/common/PageHeader';
import { StatusBadge } from '@/components/portal/common/StatusBadge';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useAttendanceStore } from '@/store/portal/useAttendanceStore';
import { AttendancePageSkeleton } from '@/components/portal/skeletons';
import { usePortalLoading } from '@/hooks/usePortalLoading';
import { buildAttendanceForMonth, hoursWorked } from '@/mockData/attendance';
import { RegularizationModal } from './RegularizationModal';
import { FacialRecognitionModal } from './FacialRecognitionModal';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

type ViewMode = 'month' | 'week';

export function AttendanceView() {
  const now = new Date();
  const storeLogs = useAttendanceStore((s) => s.logs);

  const [mode, setMode] = useState<ViewMode>('month');
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [weekStart, setWeekStart] = useState(() => {
    const start = new Date(now);
    start.setDate(now.getDate() - ((now.getDay() + 6) % 7));
    start.setHours(0, 0, 0, 0);
    return start;
  });

  const [regOpen, setRegOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);

  const storeLogMap = useMemo(() => {
    const map = new Map<string, AttendanceDay>();
    storeLogs
      .filter((l) => l.userId === 'EMP0042')
      .forEach((l) => map.set(l.date, l));
    return map;
  }, [storeLogs]);

  const monthLogs = useMemo(() => {
    const built = buildAttendanceForMonth('EMP0042', year, month);
    const map = new Map(built.map((l) => [l.date, l]));
    const prefix = `${year}-${pad(month + 1)}`;
    storeLogMap.forEach((log, date) => {
      if (date.startsWith(prefix)) map.set(date, log);
    });
    return map;
  }, [year, month, storeLogMap]);

  const monthStats = useMemo(() => {
    let totalMinutes = 0;
    let present = 0;
    let absent = 0;
    monthLogs.forEach((log) => {
      if (log.status === 'absent') absent += 1;
      if (log.status === 'present' || log.status === 'half-day') {
        present += 1;
        totalMinutes += hoursWorked(log);
      }
    });
    return { present, absent, total: minutesToLabel(totalMinutes) };
  }, [monthLogs]);

  function shiftMonth(delta: number) {
    let m = month + delta;
    let y = year;
    if (m < 0) {
      m = 11;
      y -= 1;
    } else if (m > 11) {
      m = 0;
      y += 1;
    }
    setMonth(m);
    setYear(y);
  }

  function goToday() {
    setYear(now.getFullYear());
    setMonth(now.getMonth());
    setWeekStart(() => {
      const start = new Date(now);
      start.setDate(now.getDate() - ((now.getDay() + 6) % 7));
      start.setHours(0, 0, 0, 0);
      return start;
    });
  }

  function shiftWeek(delta: number) {
    setWeekStart((prev) => new Date(prev.getTime() + delta * 7 * 86400000));
  }

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOffset = (new Date(year, month, 1).getDay() + 6) % 7; // Monday-first
  const todayStr = dstr(now);

  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => new Date(weekStart.getTime() + i * 86400000)),
    [weekStart],
  );

  const loading = usePortalLoading();
  if (loading) return <AttendancePageSkeleton />;

  return (
    <div>
      <PageHeader
        title="Attendance & Time Tracker"
        subtitle="Daily check-ins, work hours and regularization requests."
        actions={
          <>
            <Button variant="outline" onClick={() => setScanOpen(true)}>
              <ScanFace className="size-4" /> Face Scan
            </Button>
            <Button onClick={() => setRegOpen(true)}>
              <Wrench className="size-4" /> Regularize
            </Button>
          </>
        }
      />

      {/* Month summary */}
      <div className="mb-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          { label: 'Days present', value: String(monthStats.present), tone: 'text-emerald-600', chip: 'bg-emerald-50' },
          { label: 'Days absent', value: String(monthStats.absent), tone: 'text-rose-600', chip: 'bg-rose-50' },
          { label: 'Total hours', value: monthStats.total, tone: 'text-indigo-600', chip: 'bg-indigo-50' },
          { label: 'Shift window', value: '9:00–18:00', tone: 'text-slate-700', chip: 'bg-slate-100' },
        ].map((stat) => (
          <div key={stat.label} className={cn('rounded-xl border border-slate-200 bg-white p-4 shadow-sm', stat.chip)}>
            <p className={cn('text-xl font-semibold tabular-nums', stat.tone)}>{stat.value}</p>
            <p className="mt-0.5 text-xs text-slate-500">{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Toolbar */}
      <Card className="mb-5 border-slate-200 shadow-sm">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(['month', 'week'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={cn(
                  'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                  mode === m ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700',
                )}
              >
                {m === 'month' ? 'Month' : 'Week'}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" onClick={mode === 'month' ? () => shiftMonth(-1) : () => shiftWeek(-1)}>
              <ChevronLeft className="size-4" />
            </Button>
            <p className="min-w-[10rem] text-center text-sm font-semibold text-slate-700">
              {mode === 'month'
                ? formatMonthYear(new Date(year, month, 1))
                : `${shortDate(dstr(weekStart))} – ${shortDate(dstr(weekDays[6]))}`}
            </p>
            <Button variant="outline" size="icon" onClick={mode === 'month' ? () => shiftMonth(1) : () => shiftWeek(1)}>
              <ChevronRight className="size-4" />
            </Button>
            <Button variant="ghost" size="sm" onClick={goToday} className="ml-1">
              Today
            </Button>
          </div>
        </CardContent>
      </Card>

      {mode === 'month' ? (
        <Card className="border-slate-200 shadow-sm">
          <CardContent className="p-4">
            <div className="grid grid-cols-7 gap-1">
              {WEEKDAYS.map((day) => (
                <div key={day} className="pb-2 text-center text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {day}
                </div>
              ))}

              {Array.from({ length: firstDayOffset }).map((_, i) => (
                <div key={`empty-${i}`} className="min-h-20 rounded-lg border border-transparent" />
              ))}

              {Array.from({ length: daysInMonth }).map((_, i) => {
                const day = i + 1;
                const date = new Date(year, month, day);
                const dateStr = dstr(date);
                const log = monthLogs.get(dateStr);
                const weekend = isWeekend(date);
                const isToday = dateStr === todayStr;

                return (
                  <div
                    key={dateStr}
                    className={cn(
                      'flex min-h-20 flex-col gap-1 rounded-lg border p-1.5 transition-colors',
                      isToday ? 'border-indigo-400 bg-indigo-50/60 ring-2 ring-indigo-200' : 'border-slate-100',
                      weekend && !isToday && 'bg-slate-50/60',
                      !log && !weekend && 'bg-slate-50/40',
                    )}
                  >
                    <span
                      className={cn(
                        'text-xs font-semibold',
                        isToday ? 'flex size-5 items-center justify-center rounded-full bg-indigo-600 text-white' : weekend ? 'text-slate-300' : 'text-slate-600',
                      )}
                    >
                      {day}
                    </span>

                    {log && log.status !== 'absent' && (
                      <div className="mt-auto space-y-0.5">
                        <p className="text-[10px] font-medium tabular-nums text-emerald-700">
                          {log.checkIn ? to12h(log.checkIn) : '—'}
                          {log.checkOut ? ` → ${to12h(log.checkOut)}` : ''}
                        </p>
                        <p className="text-[10px] tabular-nums text-slate-500">
                          {minutesToLabel(hoursWorked(log))} · {log.workMode}
                        </p>
                      </div>
                    )}
                    {log?.status === 'absent' && (
                      <p className="mt-auto text-[10px] font-semibold text-rose-500">Absent</p>
                    )}
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="border-slate-200 shadow-sm">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-left text-xs uppercase tracking-wider text-slate-400">
                    <th className="px-4 py-3 font-semibold">Day</th>
                    <th className="px-4 py-3 font-semibold">Date</th>
                    <th className="px-4 py-3 font-semibold">Check-in</th>
                    <th className="px-4 py-3 font-semibold">Check-out</th>
                    <th className="px-4 py-3 font-semibold">Hours</th>
                    <th className="px-4 py-3 font-semibold">Mode</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {weekDays.map((day) => {
                    const dateStr = dstr(day);
                    const log = monthLogs.get(dateStr);
                    const isToday = dateStr === todayStr;
                    const weekend = isWeekend(day);
                    return (
                      <tr key={dateStr} className={cn('transition-colors hover:bg-slate-50', isToday && 'bg-indigo-50/50')}>
                        <td className="px-4 py-3 font-medium text-slate-700">
                          {day.toLocaleDateString('en-US', { weekday: 'short' })}
                        </td>
                        <td className="px-4 py-3 text-slate-500">{shortDate(dateStr)}</td>
                        <td className="px-4 py-3 tabular-nums text-slate-700">{log?.checkIn ? to12h(log.checkIn) : '—'}</td>
                        <td className="px-4 py-3 tabular-nums text-slate-700">{log?.checkOut ? to12h(log.checkOut) : '—'}</td>
                        <td className="px-4 py-3 tabular-nums text-slate-700">{log ? minutesToLabel(hoursWorked(log)) : '—'}</td>
                        <td className="px-4 py-3 text-slate-500">{log?.workMode ?? '—'}</td>
                        <td className="px-4 py-3">
                          {log ? (
                            <StatusBadge status={log.status} />
                          ) : (
                            <span className="text-xs text-slate-300">
                              {weekend ? 'Weekend' : isToday ? 'Yet to check in' : 'No record'}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Recent regularization requests (read-only summary) */}
      <div className="mt-5">
        <RegularizationModal open={regOpen} onOpenChange={setRegOpen} />
        <FacialRecognitionModal open={scanOpen} onOpenChange={setScanOpen} />
      </div>

      <div className="mt-6 flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-4 text-sm shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2 text-slate-500">
          <History className="size-4 text-indigo-500" />
          <span>
            Need help? Use <button className="font-medium text-indigo-600 hover:underline" onClick={() => setRegOpen(true)}>Regularize</button>{' '}
            to correct a missed punch, or check the helpdesk for issues.
          </span>
        </div>
        <div className="flex items-center gap-2 text-slate-400">
          <Clock3 className="size-4" /> Attendance policy v4.2
        </div>
      </div>
    </div>
  );
}
