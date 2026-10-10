import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Merge Tailwind class names with conflict resolution. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Generate a unique id with a safe fallback for older browsers. */
export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

/** "Oct 2022" -> "2022" style date parsing for rendering (kept simple). */
export function formatDateRange(start?: string, end?: string): string {
  const s = start?.trim();
  const e = end?.trim();
  if (!s && !e) return '';
  if (s && e) return `${s} — ${e}`;
  if (s) return `${s} — Present`;
  return e ?? '';
}

/** Strip scheme/www so contact URLs render cleanly on a resume. */
export function displayLink(value?: string): string {
  if (!value?.trim()) return '';
  return value
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/\/$/, '');
}
