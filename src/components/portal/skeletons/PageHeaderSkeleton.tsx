import { Skeleton } from '@/components/ui/Skeleton';

export function PageHeaderSkeleton() {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <Skeleton className="h-7 w-48 sm:w-60" />
        <Skeleton className="mt-2 h-4 w-64 max-w-full sm:w-80" />
      </div>
      <div className="flex items-center gap-2">
        <Skeleton className="h-9 w-28" />
      </div>
    </div>
  );
}
