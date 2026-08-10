'use client';

import { useMemo, useState } from 'react';
import { Building2, CalendarDays, Clock3, MapPin, PartyPopper, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  dayOfWeek,
  daysBetween,
  formatMonthYear,
  fromDstr,
  isWeekend,
  shortDate,
} from '@/lib/portal';
import type { Holiday } from '@/lib/portal';
import { PageHeader } from '@/components/portal/common/PageHeader';
import { StatusBadge } from '@/components/portal/common/StatusBadge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAuthStore } from '@/store/portal/useAuthStore';
import { HolidaysPageSkeleton } from '@/components/portal/skeletons';
import { usePortalLoading } from '@/hooks/usePortalLoading';
import { holidaysForLocation } from '@/mockData/holidays';
import { PORTAL_LOCATIONS } from '@/lib/portal';

export function HolidaysView() {
  const currentUser = useAuthStore((s) => s.currentUser);
  const [location, setLocation] = useState<string>(
    currentUser?.location ?? 'Hyderabad - India',
  );

  const holidays = useMemo(() => holidaysForLocation(location), [location]);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const upcoming = holidays.filter((h) => fromDstr(h.date) >= today);

  const grouped = useMemo(() => {
    const map = new Map<string, Holiday[]>();
    holidays.forEach((h) => {
      const key = h.date.slice(0, 7);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(h);
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [holidays]);

  const loading = usePortalLoading();
  if (loading) return <HolidaysPageSkeleton />;

  const mandatoryCount = holidays.filter((h) => h.type === 'Mandatory').length;

  return (
    <div>
      <PageHeader
        title="Holiday Calendar"
        subtitle="Official company holidays for the current calendar year."
        actions={
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 shadow-sm">
            <MapPin className="size-4 text-indigo-500" />
            <Select value={location} onValueChange={setLocation}>
              <SelectTrigger className="w-48 border-0 bg-transparent shadow-none focus:ring-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PORTAL_LOCATIONS.map((loc) => (
                  <SelectItem key={loc} value={loc}>
                    {loc}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        }
      />

      {/* Quick stats + next holiday */}
      <div className="mb-5 grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card className="border-slate-200 shadow-sm">
          <CardContent className="flex items-center gap-3 p-4">
            <span className="flex size-10 items-center justify-center rounded-lg bg-violet-100 text-violet-600">
              <CalendarDays className="size-5" />
            </span>
            <div>
              <p className="text-xl font-semibold tabular-nums text-slate-900">{holidays.length}</p>
              <p className="text-xs text-slate-500">Holidays · {location}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-slate-200 shadow-sm">
          <CardContent className="flex items-center gap-3 p-4">
            <span className="flex size-10 items-center justify-center rounded-lg bg-indigo-100 text-indigo-600">
              <Sparkles className="size-5" />
            </span>
            <div>
              <p className="text-xl font-semibold tabular-nums text-slate-900">{mandatoryCount}</p>
              <p className="text-xs text-slate-500">Mandatory holidays</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-slate-200 shadow-sm">
          <CardContent className="flex items-center gap-3 p-4">
            <span className="flex size-10 items-center justify-center rounded-lg bg-emerald-100 text-emerald-600">
              <PartyPopper className="size-5" />
            </span>
            <div className="min-w-0">
              {upcoming[0] ? (
                <>
                  <p className="truncate text-sm font-semibold text-slate-900">{upcoming[0].name}</p>
                  <p className="text-xs text-slate-500">
                    {shortDate(upcoming[0].date)} · in {daysBetween(today, fromDstr(upcoming[0].date))} days
                  </p>
                </>
              ) : (
                <p className="text-sm text-slate-400">No upcoming holidays</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Timeline grouped by month */}
      <Card className="border-slate-200 shadow-sm">
        <CardContent className="p-4 md:p-6">
          {grouped.length === 0 && (
            <p className="py-12 text-center text-sm text-slate-400">No holidays for this location.</p>
          )}

          <div className="space-y-8">
            {grouped.map(([monthKey, monthHolidays]) => (
              <div key={monthKey}>
                <div className="mb-3 flex items-center gap-3">
                  <p className="text-sm font-semibold text-slate-900">
                    {formatMonthYear(fromDstr(`${monthKey}-01`))}
                  </p>
                  <span className="h-px flex-1 bg-slate-100" />
                  <span className="text-xs text-slate-400">
                    {monthHolidays.length} holiday{monthHolidays.length > 1 ? 's' : ''}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {monthHolidays.map((holiday) => {
                    const date = fromDstr(holiday.date);
                    const days = daysBetween(today, date);
                    const upcomingFlag = days >= 0;
                    const weekend = isWeekend(date);
                    return (
                      <div
                        key={holiday.id}
                        className={cn(
                          'group flex items-center gap-4 rounded-xl border p-4 transition-all hover:-translate-y-0.5 hover:shadow-md',
                          upcomingFlag ? 'border-indigo-100 bg-white hover:border-indigo-300' : 'border-slate-100 bg-slate-50/50',
                        )}
                      >
                        <div className="flex size-14 shrink-0 flex-col items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-sm">
                          <span className="text-lg font-bold leading-none">{date.getDate()}</span>
                          <span className="text-[10px] uppercase tracking-wider opacity-80">
                            {date.toLocaleDateString('en-US', { month: 'short' })}
                          </span>
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-slate-800">{holiday.name}</p>
                          <p className="text-xs text-slate-500">{dayOfWeek(date)}</p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            <StatusBadge status={holiday.type} />
                            <span
                              className={cn(
                                'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium',
                                weekend ? 'bg-slate-100 text-slate-500' : 'bg-emerald-100 text-emerald-700',
                              )}
                            >
                              <Clock3 className="size-3" />
                              {weekend ? 'Weekend' : 'Weekday'}
                            </span>
                            {upcomingFlag && (
                              <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-600">
                                {days === 0 ? 'Today' : `in ${days}d`}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="mt-5 flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-500 shadow-sm">
        <Building2 className="size-4 text-indigo-500" />
        Restricted/Optional holidays count towards earned leave when availed — check the leave policy for details.
      </div>
    </div>
  );
}
