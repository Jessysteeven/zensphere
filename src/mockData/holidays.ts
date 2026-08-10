import type { Holiday } from '@/lib/portal';
import { dstr } from '@/lib/portal';

interface HolidayRule {
  name: string;
  location: string;
  month: number; // 1-indexed
  day: number;
  type: Holiday['type'];
  description: string;
}

const RULES: HolidayRule[] = [
  // Hyderabad
  { name: 'Republic Day', location: 'Hyderabad - India', month: 1, day: 26, type: 'Mandatory', description: 'Constitution of India adoption.' },
  { name: 'Holi', location: 'Hyderabad - India', month: 3, day: 4, type: 'Mandatory', description: 'Festival of colours.' },
  { name: 'Ugadi', location: 'Hyderabad - India', month: 3, day: 19, type: 'Restricted/Optional', description: 'Telugu New Year.' },
  { name: 'Independence Day', location: 'Hyderabad - India', month: 8, day: 15, type: 'Mandatory', description: 'National holiday.' },
  { name: 'Ganesh Chaturthi', location: 'Hyderabad - India', month: 9, day: 15, type: 'Restricted/Optional', description: 'Ganesh festival.' },
  { name: 'Gandhi Jayanti', location: 'Hyderabad - India', month: 10, day: 2, type: 'Mandatory', description: 'Birth anniversary of Mahatma Gandhi.' },
  { name: 'Diwali', location: 'Hyderabad - India', month: 11, day: 8, type: 'Mandatory', description: 'Festival of lights.' },
  { name: 'Christmas', location: 'Hyderabad - India', month: 12, day: 25, type: 'Mandatory', description: 'Christmas day.' },
  // Bengaluru
  { name: 'Ugadi', location: 'Bengaluru - India', month: 3, day: 19, type: 'Mandatory', description: 'Kannada New Year.' },
  { name: 'Independence Day', location: 'Bengaluru - India', month: 8, day: 15, type: 'Mandatory', description: 'National holiday.' },
  { name: 'Karnataka Rajyotsava', location: 'Bengaluru - India', month: 11, day: 1, type: 'Mandatory', description: 'State formation day.' },
  { name: 'Christmas', location: 'Bengaluru - India', month: 12, day: 25, type: 'Mandatory', description: 'Christmas day.' },
  // US Remote
  { name: 'New Year\'s Day', location: 'US - Remote', month: 1, day: 1, type: 'Mandatory', description: 'Calendar new year.' },
  { name: 'MLK Day', location: 'US - Remote', month: 1, day: 19, type: 'Mandatory', description: 'Martin Luther King Jr. Day.' },
  { name: 'Memorial Day', location: 'US - Remote', month: 5, day: 25, type: 'Mandatory', description: 'Memorial Day.' },
  { name: 'Independence Day', location: 'US - Remote', month: 7, day: 4, type: 'Mandatory', description: 'US Independence Day.' },
  { name: 'Labor Day', location: 'US - Remote', month: 9, day: 7, type: 'Mandatory', description: 'Labor Day.' },
  { name: 'Thanksgiving', location: 'US - Remote', month: 11, day: 26, type: 'Mandatory', description: 'Thanksgiving Day.' },
  { name: 'Christmas', location: 'US - Remote', month: 12, day: 25, type: 'Mandatory', description: 'Christmas day.' },
];

/** Holidays for the current calendar year (keeps countdown demos evergreen). */
export const HOLIDAYS: Holiday[] = RULES.map((rule, i) => ({
  id: `HOL-${i + 1}`,
  name: rule.name,
  date: dstr(new Date(new Date().getFullYear(), rule.month - 1, rule.day)),
  location: rule.location,
  type: rule.type,
  description: rule.description,
}));

export function holidaysForLocation(location: string): Holiday[] {
  return HOLIDAYS.filter((h) => h.location === location).sort((a, b) =>
    a.date.localeCompare(b.date),
  );
}

export function upcomingHolidays(location: string, limit: number): Holiday[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return holidaysForLocation(location)
    .filter((h) => new Date(h.date) >= today)
    .slice(0, limit);
}
