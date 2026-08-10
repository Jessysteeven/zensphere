import { Skeleton } from '@/components/ui/Skeleton';
import { PageHeaderSkeleton } from './PageHeaderSkeleton';
import { TableSectionSkeleton } from './TableSectionSkeleton';

export function HelpdeskPageSkeleton() {
  return (
    <div aria-busy="true">
      <PageHeaderSkeleton />

      <div className="mb-5 flex items-center gap-1.5">
        <Skeleton className="h-9 w-24 rounded-lg" />
        <Skeleton className="h-9 w-28 rounded-lg" />
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Skeleton className="h-7 w-20 rounded-full" />
        <Skeleton className="h-7 w-24 rounded-full" />
        <Skeleton className="h-7 w-20 rounded-full" />
      </div>

      <TableSectionSkeleton rows={5} columns={7} />
    </div>
  );
}
