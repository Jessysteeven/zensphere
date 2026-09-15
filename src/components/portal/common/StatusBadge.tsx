import { cn } from '@/lib/utils';

type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'primary' | 'violet';

const TONE_CLASSES: Record<Tone, string> = {
  success: 'bg-emerald-100 text-emerald-700 ring-emerald-600/20',
  warning: 'bg-amber-100 text-amber-700 ring-amber-600/20',
  danger: 'bg-rose-100 text-rose-700 ring-rose-600/20',
  info: 'bg-sky-100 text-sky-700 ring-sky-600/20',
  neutral: 'bg-slate-100 text-slate-600 ring-slate-600/10',
  primary: 'bg-indigo-100 text-indigo-700 ring-indigo-600/20',
  violet: 'bg-violet-100 text-violet-700 ring-violet-600/20',
};

const DOT_CLASSES: Record<Tone, string> = {
  success: 'bg-emerald-500',
  warning: 'bg-amber-500',
  danger: 'bg-rose-500',
  info: 'bg-sky-500',
  neutral: 'bg-slate-400',
  primary: 'bg-indigo-500',
  violet: 'bg-violet-500',
};

const STATUS_TONE: Record<string, Tone> = {
  // Attendance
  present: 'success',
  'half-day': 'warning',
  absent: 'danger',
  leave: 'info',
  // Leave
  Approved: 'success',
  Pending: 'warning',
  Rejected: 'danger',
  // Tickets
  Open: 'info',
  'In Progress': 'warning',
  Resolved: 'success',
  Closed: 'neutral',
  // Priority
  Low: 'neutral',
  Medium: 'info',
  High: 'warning',
  Urgent: 'danger',
  LOW: 'neutral',
  MEDIUM: 'info',
  HIGH: 'warning',
  URGENT: 'danger',
  // Holiday type
  Mandatory: 'primary',
  'Restricted/Optional': 'violet',
};

interface StatusBadgeProps {
  status: string;
  tone?: Tone;
  showDot?: boolean;
  className?: string;
  label?: string;
}

/** Maps semantic statuses (Present / Approved / Open / Urgent…) to tone colors. */
export function StatusBadge({ status, tone, showDot = true, className, label }: StatusBadgeProps) {
  const resolvedTone = tone ?? STATUS_TONE[status] ?? 'neutral';
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1 ring-inset',
        TONE_CLASSES[resolvedTone],
        className,
      )}
    >
      {showDot && (
        <span className={cn('size-1.5 rounded-full', DOT_CLASSES[resolvedTone])} />
      )}
      {label ?? status}
    </span>
  );
}
