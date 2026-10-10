import { cn } from '@/lib/utils';
import { initials } from '@/lib/portal';

interface AvatarProps {
  name: string;
  color?: string;
  className?: string;
  textClassName?: string;
  src?: string | null;
}

export function Avatar({ name, color, className, textClassName, src }: AvatarProps) {
  if (src) {
    return (
      <span
        title={name}
        className={cn(
          'inline-flex shrink-0 overflow-hidden rounded-full bg-slate-500 shadow-sm',
          className,
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={name} className="h-full w-full object-cover" />
      </span>
    );
  }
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