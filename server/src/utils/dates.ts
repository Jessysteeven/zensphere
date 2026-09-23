/**
 * Date helpers. Attendance/"today" day boundaries are computed in the company
 * timezone (Asia/Kolkata) and stored as the instant of that calendar day's
 * midnight, so results are identical no matter which timezone the server
 * process itself runs in (Render runs UTC; employees live in IST).
 */

const TIME_ZONE = 'Asia/Kolkata';
const IST_OFFSET_MS = (() => {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const parts = dtf.formatToParts(new Date());
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asUtc = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour'),
    get('minute'),
    get('second'),
  );
  return Math.round(asUtc - Date.now());
})();

function tzDateParts(date: Date): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return { year: get('year'), month: get('month'), day: get('day') };
}

/** The instant of midnight (start) of (year, month, day) in the company timezone. */
function dayStartInTz(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day) - IST_OFFSET_MS);
}

export function startOfDay(date: Date): Date {
  const p = tzDateParts(date);
  return dayStartInTz(p.year, p.month, p.day);
}

export function startOfToday(): Date {
  return startOfDay(new Date());
}

/** Parses "YYYY-MM-DD" into the company-timezone midnight instant. */
export function dateOnly(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return dayStartInTz(y, m, d);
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

/** Current month as "YYYY-MM". */
export function currentMonth(): string {
  const p = tzDateParts(new Date());
  return `${p.year}-${String(p.month).padStart(2, '0')}`;
}

/** "YYYY-MM" -> [startOfMonth, startOfNextMonth) in the company timezone. */
export function monthRange(month: string): [Date, Date] {
  const [y, m] = month.split('-').map(Number);
  const next = m === 12 ? [y + 1, 1] : [y, m + 1];
  return [dayStartInTz(y, m, 1), dayStartInTz(next[0], next[1], 1)];
}