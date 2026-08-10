import { cn } from '@/lib/utils';
import { Skeleton } from '@/components/ui/Skeleton';

export interface ProfileCardSkeletonProps {
  avatarClassName?: string;
  lines?: number;
  className?: string;
}

export function ProfileCardSkeleton({
  avatarClassName,
  lines = 2,
  className,
}: ProfileCardSkeletonProps) {
  return (
    <div className={cn('flex items-center gap-3', className)} aria-busy="true">
      <Skeleton className={cn('rounded-full', avatarClassName ?? 'size-12')} />
      <div className="min-w-0 flex-1 space-y-2">
        <Skeleton className="h-4 w-32" />
        {Array.from({ length: Math.max(0, lines - 1) }).map((_, i) => (
          <Skeleton key={i} className={cn('h-3', i % 2 === 0 ? 'w-24' : 'w-36')} />
        ))}
      </div>
    </div>
  );
}
