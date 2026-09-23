/** Date helpers. Day boundaries for attendance/"today" use the company
 *  timezone (Asia/Kolkata) so they align with the employees' calendar day
 *  even when the server itself runs in UTC. */

const TIME_ZONE = 'Asia/Kolkata';

function tzDateParts(date: Date, timeZone: string): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return { year: get('year'), month: get('month'), day: get('day') };
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function startOfToday(): Date {
  const p = tzDateParts(new Date(), TIME_ZONE);
  return new Date(p.year, p.month - 1, p.day);
}

/** Parses "YYYY-MM-DD" into a local Date at midnight. */
export function dateOnly(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

/** Inclusive number of calendar days between two dates. */
export function dayCountInclusive(start: Date, end: Date): number {
  const ms = end.getTime() - start.getTime();
  return Math.round(ms / (1000 * 60 * 60 * 24)) + 1;
}

/** Current month as "YYYY-MM" (company timezone). */
export function currentMonth(): string {
  const p = tzDateParts(new Date(), TIME_ZONE);
  return `${p.year}-${String(p.month).padStart(2, '0')}`;
}

/** "YYYY-MM" -> [startOfMonth, startOfNextMonth). */
export function monthRange(month: string): [Date, Date] {
  const [y, m] = month.split('-').map(Number);
  return [new Date(y, m - 1, 1), new Date(y, m, 1)];
}
