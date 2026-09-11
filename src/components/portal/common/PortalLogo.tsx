import { Activity } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PortalLogoProps {
  className?: string;
  compact?: boolean;
  inverse?: boolean;
}

export function PortalLogo({ className, compact = false, inverse = false }: PortalLogoProps) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 shadow-sm">
        <Activity className="size-4 text-white" strokeWidth={2.5} />
      </span>
      {!compact && (
        <span className={cn('text-base font-semibold tracking-tight', inverse ? 'text-white' : 'text-slate-900')}>
          Zen
          <span className="font-light text-indigo-400">Sphere</span>
        </span>
      )}
    </div>
  );
}
