import { cn } from '@/lib/utils';
import { initials } from '@/lib/portal';

interface AvatarProps {
  name: string;
  color?: string;
  className?: string;
  textClassName?: string;
}

export function Avatar({ name, color, className, textClassName }: AvatarProps) {
  return (
    <span
      aria-hidden
      className={cn(
        'inline-flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white shadow-sm',
        color ?? 'bg-slate-500',
        className,
      )}
    >
      <span className={cn('select-none', textClassName)}>{initials(name)}</span>
    </span>
  );
}
