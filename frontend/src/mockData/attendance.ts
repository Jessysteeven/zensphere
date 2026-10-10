import type { AttendanceDay, AttendanceStatus } from '@/lib/portal';
import { dstr, pad } from '@/lib/portal';

/** Deterministic PRNG (mulberry32) so month grids render identically on SSR + client. */
function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function isWeekday(y: number, m: number, d: number): boolean {
  const day = new Date(y, m, d).getDay();
  return day !== 0 && day !== 6;
}

function parseTime(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h * 60 + m) * 60000;
}

/**
 * Builds deterministic attendance logs for a given month.
 * - Only weekdays are logged (weekends are non-working).
 * - Future days are skipped.
 * - When the month is the current month, `today` is intentionally left
 *   without a log so the dashboard Check-In widget stays interactive.
 */
export function buildAttendanceForMonth(
  userId: string,
  year: number,
  month: number, // 0-indexed
  now: Date = new Date(),
): AttendanceDay[] {
  const logs: AttendanceDay[] = [];
  const todayStr = dstr(now);
  const isCurrentMonth = year === now.getFullYear() && month === now.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = new Date(year, month, day);
    const dateStr = dstr(date);

    if (!isWeekday(year, month, day)) continue;
    if (dateStr > todayStr) continue;
    if (isCurrentMonth && dateStr === todayStr) continue;

    const rand = seededRandom(year * 10000 + month * 100 + day);

    let status: AttendanceStatus = 'present';
    let checkIn: string | null = null;
    let checkOut: string | null = null;

    const roll = rand();
    if (roll < 0.14) {
      status = 'absent';
    } else if (roll < 0.22) {
      status = 'half-day';
      checkIn = `${pad(9 + Math.floor(rand() * 2))}:${pad(Math.floor(rand() * 60))}`;
      checkOut = '13:00';
    } else {
      status = 'present';
      checkIn = `${pad(9 + Math.floor(rand() * 2))}:${pad(Math.floor(rand() * 60))}`;
      checkOut = `${pad(17 + Math.floor(rand() * 2))}:${pad(Math.floor(rand() * 60))}`;
    }

    const workModeRoll = rand();
    const workMode =
      workModeRoll < 0.62
        ? 'Office'
        : workModeRoll < 0.8
          ? 'WFH'
          : workModeRoll < 0.9
            ? 'Remote'
            : 'Field';

    const workedSeconds =
      checkIn && checkOut ? Math.round((parseTime(checkOut) - parseTime(checkIn)) / 1000) : 0;
    const durationMinutes = Math.round(workedSeconds / 60);

    logs.push({
      id: `${userId}-${dateStr}`,
      userId,
      date: dateStr,
      checkIn,
      checkOut,
      activeSince: null,
      activeSinceSeconds: null,
      workedSeconds,
      durationMinutes,
      status,
      workMode,
    });
  }

  return logs;
}

export function hoursWorked(log: AttendanceDay): number {
  if (log.status !== 'present' && log.status !== 'half-day') return 0;
  if (log.durationMinutes > 0) return log.durationMinutes;
  if (!log.checkIn || !log.checkOut) return 0;
  const [ih, im] = log.checkIn.split(':').map(Number);
  const [oh, om] = log.checkOut.split(':').map(Number);
  const diff = (oh * 60 + om) - (ih * 60 + im);
  return Math.max(0, diff);
}
