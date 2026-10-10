'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  CircleDollarSign,
  Clock3,
  LifeBuoy,
  Palmtree,
  PartyPopper,
  Sunrise,
  Timer,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { LeaveType } from '@/lib/portal';
import {
  dstr,
  daysBetween,
  fromDstr,
  LEAVE_TYPE_LABELS,
  minutesToLabel,
  pad,
  shortDate,
  TICKET_CATEGORY_LABELS,
  timeToMinutes,
  to12h,
} from '@/lib/portal';
import { GreetingBanner } from './GreetingBanner';
import { CheckInWidget } from './CheckInWidget';
import { QuickCallStrip } from './QuickCallStrip';
import { ProgressBar } from '@/components/portal/common/ProgressBar';
import { StatusBadge } from '@/components/portal/common/StatusBadge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuthStore } from '@/store/portal/useAuthStore';
import { useAttendanceStore } from '@/store/portal/useAttendanceStore';
import { useLeaveStore } from '@/store/portal/useLeaveStore';
import { useHelpdeskStore } from '@/store/portal/useHelpdeskStore';
import { DashboardWidgetSkeleton } from '@/components/portal/skeletons';
import { usePortalLoading } from '@/hooks/usePortalLoading';
import { LEAVE_BALANCES } from '@/mockData/leaves';
import { hoursWorked } from '@/mockData/attendance';
import { upcomingHolidays } from '@/mockData/holidays';

const BALANCE_STYLES: Record<LeaveType, { icon: LucideIcon; bar: string; chip: string }> = {
  CASUAL: { icon: Palmtree, bar: 'bg-sky-500', chip: 'bg-sky-100 text-sky-700' },
  SICK: { icon: CircleDollarSign, bar: 'bg-amber-500', chip: 'bg-amber-100 text-amber-700' },
  EARNED: { icon: CalendarDays, bar: 'bg-indigo-500', chip: 'bg-indigo-100 text-indigo-700' },
};

interface ActivityEntry {
  id: string;
  icon: LucideIcon;
  iconClass: string;
  title: string;
  subtitle: string;
  date: string;
}

function buildActivity(
  allLogs: ReturnType<typeof useAttendanceStore.getState>['logs'],
  leaves: ReturnType<typeof useLeaveStore.getState>['requests'],
  tickets: ReturnType<typeof useHelpdeskStore.getState>['tickets'],
) {
  const entries: ActivityEntry[] = [];

  const myLogs = allLogs
    .filter((l) => l.userId === 'EMP0042')
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);

  myLogs.forEach((log) => {
    const isToday = log.date === dstr(new Date());
    entries.push({
      id: `att-${log.id}`,
      icon: CalendarClock,
      iconClass: 'bg-emerald-100 text-emerald-600',
      title: isToday
        ? log.checkOut
          ? `Checked out at ${to12h(log.checkOut)}`
          : `Checked in at ${to12h(log.checkIn)}`
        : log.status === 'absent'
          ? 'Marked absent'
          : log.status === 'half-day'
            ? 'Half-day · logged'
            : `Present · ${minutesToLabel(hoursWorked(log))}`,
      subtitle: isToday ? 'Today' : shortDate(log.date),
      date: log.date,
    });
  });

  const myLeaves = leaves
    .filter((r) => r.userId === 'EMP0042')
    .sort((a, b) => b.appliedOn.localeCompare(a.appliedOn))
    .slice(0, 4);

  myLeaves.forEach((leave) => {
    entries.push({
      id: `lv-${leave.id}`,
      icon: Palmtree,
      iconClass:
        leave.status === 'Approved'
          ? 'bg-indigo-100 text-indigo-600'
          : leave.status === 'Rejected'
            ? 'bg-rose-100 text-rose-600'
            : 'bg-amber-100 text-amber-600',
      title: `${LEAVE_TYPE_LABELS[leave.type]} leave ${leave.status.toLowerCase()} · ${leave.totalDays} day${leave.totalDays > 1 ? 's' : ''}`,
      subtitle: leave.status === 'Pending' ? 'Under review' : leave.approverNotes || 'See details',
      date: leave.appliedOn,
    });
  });

  const myTickets = tickets
    .filter((t) => t.userId === 'EMP0042')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 4);

  myTickets.forEach((ticket) => {
    entries.push({
      id: `tk-${ticket.id}`,
      icon: LifeBuoy,
      iconClass: 'bg-sky-100 text-sky-600',
      title: `${ticket.status === 'Open' ? 'Raised' : 'Updated'} ticket · ${ticket.subject}`,
      subtitle: `${ticket.id} · ${TICKET_CATEGORY_LABELS[ticket.category]}`,
      date: ticket.createdAt,
    });
  });

  return entries.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
}

function weekStats(allLogs: ReturnType<typeof useAttendanceStore.getState>['logs']) {
  const logs = allLogs.filter((l) => l.userId === 'EMP0042');
  const now = new Date();
  const start = new Date(now);
  start.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  start.setHours(0, 0, 0, 0);

  const weekLogs = logs.filter((l) => fromDstr(l.date) >= start && fromDstr(l.date) <= now);

  let totalMinutes = 0;
  let checkInSum = 0;
  let presentCount = 0;
  let onTimeCount = 0;

  weekLogs.forEach((log) => {
    if (log.status === 'present' || log.status === 'half-day') {
      totalMinutes += hoursWorked(log);
      presentCount += 1;
      if (log.checkIn) {
        checkInSum += timeToMinutes(log.checkIn);
        if (timeToMinutes(log.checkIn) <= 9 * 60 + 15) onTimeCount += 1;
      }
    }
  });

  return {
    hours: minutesToLabel(totalMinutes),
    presentDays: presentCount,
    avgCheckIn:
      presentCount > 0
        ? to12h(`${pad(Math.floor(checkInSum / presentCount / 60))}:${pad(Math.floor((checkInSum / presentCount) % 60))}`)
        : '—',
    onTimeRate: presentCount > 0 ? Math.round((onTimeCount / presentCount) * 100) : 0,
  };
}

export function DashboardView() {
  const user = useAuthStore((s) => s.currentUser);
  const logs = useAttendanceStore((s) => s.logs);
  const leaves = useLeaveStore((s) => s.requests);
  const tickets = useHelpdeskStore((s) => s.tickets);

  const activity = useMemo(
    () => buildActivity(logs, leaves, tickets),
    [logs, leaves, tickets],
  );
  const stats = useMemo(() => weekStats(logs), [logs]);

  const loading = usePortalLoading();
  if (loading) return <DashboardWidgetSkeleton />;
  if (!user) return null;
  const holidays = upcomingHolidays(user.location, 2);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const myPendingLeaves = leaves.filter((r) => r.userId === user.id && r.status === 'Pending').length;
  const myOpenTickets = tickets.filter((t) => t.userId === user.id && (t.status === 'Open' || t.status === 'In Progress')).length;

  const statCards = [
    { label: 'Hours this week', value: stats.hours, icon: Timer, tone: 'bg-indigo-50 text-indigo-600' },
    { label: 'Avg check-in', value: stats.avgCheckIn, icon: Sunrise, tone: 'bg-emerald-50 text-emerald-600' },
    { label: 'On-time rate', value: `${stats.onTimeRate}%`, icon: TrendingUp, tone: 'bg-amber-50 text-amber-600' },
    { label: 'Days present', value: String(stats.presentDays), icon: CheckCircle2, tone: 'bg-sky-50 text-sky-600' },
  ];

  return (
    <div className="space-y-5">
      <GreetingBanner user={user} />

      <QuickCallStrip />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <CheckInWidget />

        {/* Leave balances */}
        <Card className="border-slate-200 shadow-sm">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold">Leave Balance</CardTitle>
            <Link href="/leaves" className="flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700">
              Manage <ArrowRight className="size-3" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-4">
            {LEAVE_BALANCES.map((balance) => {
              const style = BALANCE_STYLES[balance.type];
              const Icon = style.icon;
              const percent = Math.round((balance.used / balance.total) * 100);
              return (
                <div key={balance.type}>
                  <div className="mb-1.5 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className={cn('flex size-7 items-center justify-center rounded-lg', style.chip)}>
                        <Icon className="size-4" />
                      </span>
                      <span className="text-sm font-medium text-slate-700">{LEAVE_TYPE_LABELS[balance.type]} Leave</span>
                    </div>
                    <span className="text-xs text-slate-500">
                      <span className="font-semibold text-slate-800">{balance.total - balance.used}</span>/{balance.total} left
                    </span>
                  </div>
                  <ProgressBar value={percent} color={style.bar} />
                  <p className="mt-1 text-right text-[10px] text-slate-400">{percent}% used</p>
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* Upcoming holidays */}
        <Card className="border-slate-200 shadow-sm">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold">Upcoming Holidays</CardTitle>
            <Link href="/holidays" className="flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700">
              View all <ArrowRight className="size-3" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {holidays.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-400">No upcoming holidays.</p>
            ) : (
              holidays.map((holiday) => {
                const days = daysBetween(today, fromDstr(holiday.date));
                const weekend = fromDstr(holiday.date).getDay() === 0 || fromDstr(holiday.date).getDay() === 6;
                return (
                  <div
                    key={holiday.id}
                    className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-3 transition-colors hover:border-indigo-200 hover:bg-indigo-50/40"
                  >
                    <span className="flex size-10 shrink-0 flex-col items-center justify-center rounded-lg bg-violet-100 text-violet-700">
                      <PartyPopper className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-800">{holiday.name}</p>
                      <p className="text-xs text-slate-500">
                        {shortDate(holiday.date)} · {weekend ? 'Weekend' : 'Weekday'}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-violet-100 px-2.5 py-1 text-xs font-semibold text-violet-700">
                      {days === 0 ? 'Today' : `in ${days}d`}
                    </span>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Weekly stats */}
        <Card className="border-slate-200 shadow-sm lg:col-span-1">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm font-semibold">
              <Clock3 className="size-4 text-indigo-500" /> This Week
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3">
            {statCards.map((stat) => {
              const Icon = stat.icon;
              return (
                <div key={stat.label} className="rounded-xl border border-slate-100 p-3">
                  <span className={cn('flex size-8 items-center justify-center rounded-lg', stat.tone)}>
                    <Icon className="size-4" />
                  </span>
                  <p className="mt-2 text-lg font-semibold tabular-nums text-slate-900">{stat.value}</p>
                  <p className="text-xs text-slate-500">{stat.label}</p>
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* Recent activity */}
        <Card className="border-slate-200 shadow-sm lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold">Recent Activity</CardTitle>
            <div className="flex gap-2">
              {myPendingLeaves > 0 && <StatusBadge status={`${myPendingLeaves} leave pending`} />}
              {myOpenTickets > 0 && <StatusBadge status={`${myOpenTickets} open tickets`} />}
            </div>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-slate-100">
              {activity.map((entry) => {
                const Icon = entry.icon;
                return (
                  <li key={entry.id} className="flex items-center gap-3 py-3">
                    <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-full', entry.iconClass)}>
                      <Icon className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-800">{entry.title}</p>
                      <p className="truncate text-xs text-slate-500">{entry.subtitle}</p>
                    </div>
                    <span className="shrink-0 text-xs text-slate-400">
                      {entry.date === dstr(new Date()) ? 'Today' : shortDate(entry.date)}
                    </span>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
