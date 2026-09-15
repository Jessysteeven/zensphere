// ============================================================================
// ZenSphere — Enterprise Employee Portal
// Shared domain types + date/time helpers used across the mock portal.
// ============================================================================

export type Role = 'employee' | 'hr' | 'admin';

export interface Employee {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
  designation: string;
  department: string;
  employeeId: string;
  location: string;
  joinedOn: string;
  phone: string;
  avatarColor: string;
  avatarImage?: string | null;
}

export type AttendanceStatus = 'present' | 'half-day' | 'absent' | 'leave';
export type WorkMode = 'Office' | 'WFH' | 'Field' | 'Remote';

export interface AttendanceDay {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD (local)
  checkIn: string | null; // HH:MM (first check-in of the day)
  checkOut: string | null; // HH:MM (most recent check-out)
  activeSince: string | null; // HH:MM — current active segment start; null when clocked out
  activeSinceSeconds: number | null; // exact seconds-of-day of the active segment start
  workedSeconds: number; // exact accumulated worked seconds across all segments today
  durationMinutes: number; // minute-rounded worked time (reports)
  status: AttendanceStatus;
  workMode: WorkMode;
}

export interface RegularizationRequest {
  id: string;
  date: string;
  checkIn: string;
  checkOut: string;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
}

export type LeaveType = 'CASUAL' | 'SICK' | 'EARNED';
export type LeaveStatus = 'Pending' | 'Approved' | 'Rejected';

export interface LeaveRequest {
  id: string;
  userId: string;
  type: LeaveType;
  startDate: string;
  endDate: string;
  totalDays: number;
  status: LeaveStatus;
  reason: string;
  approverNotes: string;
  appliedOn: string;
}

export interface LeaveBalance {
  type: LeaveType;
  total: number;
  used: number;
}

export type TicketCategory =
  | 'PAYROLL'
  | 'IT_EQUIPMENT'
  | 'HR_POLICY'
  | 'GENERAL';

export type TicketPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type TicketStatus = 'Open' | 'In Progress' | 'Resolved' | 'Closed';

export interface TicketResponse {
  id: string;
  author: string;
  authorRole: string;
  body: string;
  createdAt: string;
}

export interface Ticket {
  id: string;
  userId: string;
  category: TicketCategory;
  priority: TicketPriority;
  subject: string;
  description: string;
  status: TicketStatus;
  createdAt: string;
  assignedTo: string;
  attachments: string[];
  responses: TicketResponse[];
}

export interface Holiday {
  id: string;
  name: string;
  date: string; // YYYY-MM-DD
  location: string;
  type: 'Mandatory' | 'Restricted/Optional';
  description: string;
}

// ============================================================================
// Date / time helpers
// ============================================================================

export const pad = (n: number) => String(n).padStart(2, '0');

/** Local Date -> "YYYY-MM-DD". */
export function dstr(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** "YYYY-MM-DD" -> local Date at midnight. */
export function fromDstr(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function daysBetween(a: Date, b: Date): number {
  const ms = b.getTime() - a.getTime();
  return Math.round(ms / (1000 * 60 * 60 * 24));
}

/** "HH:MM" -> minutes since midnight. */
export function timeToMinutes(value: string | null): number {
  if (!value) return 0;
  const [h, m] = value.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/** minutes -> "7h 45m". */
export function minutesToLabel(total: number): string {
  const h = Math.floor(total / 60);
  const m = Math.round(total % 60);
  if (h === 0) return `${m}m`;
  return `${h}h ${pad(m)}m`;
}

/** "HH:MM" -> "07:45 AM". */
export function to12h(time: string | null): string {
  if (!time) return '—';
  const [h, m] = time.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${pad(hour)}:${pad(m)} ${period}`;
}

export function formatLong(date: Date): string {
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatMedium(date: Date): string {
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatMonthYear(date: Date): string {
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function dayOfWeek(date: Date): string {
  return date.toLocaleDateString('en-US', { weekday: 'long' });
}

export function isWeekend(date: Date): boolean {
  const day = date.getDay();
  return day === 0 || day === 6;
}

/** "YYYY-MM-DD" -> "Aug 15" style. */
export function shortDate(value: string): string {
  return fromDstr(value).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

/** "YYYY-MM-DD" -> "Sat, Aug 15, 2026". */
export function fullDate(value: string): string {
  return formatLong(fromDstr(value));
}

/** Human friendly "2h ago" / "3d ago" / "Aug 3". */
export function relativeTime(value: string): string {
  const diff = Date.now() - fromDstr(value).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return shortDate(value);
}

/** "09:15" -> "09:15 AM". */
export function time12(value: string): string {
  return to12h(value);
}

export function getGreeting(hour: number): string {
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
}

export function initials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export const AVATAR_PALETTE = [
  'bg-indigo-500',
  'bg-emerald-500',
  'bg-amber-500',
  'bg-rose-500',
  'bg-sky-500',
  'bg-violet-500',
  'bg-teal-500',
  'bg-orange-500',
  'bg-cyan-600',
  'bg-fuchsia-500',
];

export function pickAvatarColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 100000;
  }
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
}

export const PORTAL_LOCATIONS = [
  'Hyderabad - India',
  'Bengaluru - India',
  'US - Remote',
] as const;

export const DEPARTMENTS = [
  'Engineering',
  'Design',
  'Product',
  'Human Resources',
  'Analytics',
  'Finance',
  'Operations',
] as const;

export const DESIGNATIONS = [
  'Senior Product Designer',
  'Frontend Engineer',
  'Backend Engineer',
  'Data Analyst',
  'Product Manager',
  'QA Engineer',
  'DevOps Engineer',
  'HR Manager',
  'HR Executive',
  'Finance Associate',
] as const;

export const LEAVE_TYPES: LeaveType[] = ['CASUAL', 'SICK', 'EARNED'];
export const LEAVE_TYPE_LABELS: Record<LeaveType, string> = {
  CASUAL: 'Casual',
  SICK: 'Sick',
  EARNED: 'Paid',
};
export const TICKET_CATEGORIES: TicketCategory[] = [
  'PAYROLL',
  'IT_EQUIPMENT',
  'HR_POLICY',
  'GENERAL',
];
export const TICKET_CATEGORY_LABELS: Record<TicketCategory, string> = {
  PAYROLL: 'Payroll/Payslip',
  IT_EQUIPMENT: 'IT Equipment',
  HR_POLICY: 'HR Policy',
  GENERAL: 'General Inquiry',
};
export const TICKET_PRIORITIES: TicketPriority[] = [
  'LOW',
  'MEDIUM',
  'HIGH',
  'URGENT',
];
export const TICKET_PRIORITY_LABELS: Record<TicketPriority, string> = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
  URGENT: 'Urgent',
};
export const TICKET_STATUSES: TicketStatus[] = [
  'Open',
  'In Progress',
  'Resolved',
  'Closed',
];
