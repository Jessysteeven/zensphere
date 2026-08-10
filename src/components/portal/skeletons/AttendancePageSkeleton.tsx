import { Skeleton } from '@/components/ui/Skeleton';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeaderSkeleton } from './PageHeaderSkeleton';
import { TableSectionSkeleton } from './TableSectionSkeleton';

export function AttendancePageSkeleton() {
  return (
    <div aria-busy="true">
      <PageHeaderSkeleton />

      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i} className="border-slate-200 shadow-sm">
            <CardContent className="flex items-center gap-3 p-4">
              <Skeleton className="size-9 rounded-lg" />
              <div className="space-y-2">
                <Skeleton className="h-5 w-16" />
                <Skeleton className="h-3 w-24" />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Skeleton className="h-9 w-28 rounded-lg" />
          <Skeleton className="h-9 w-28 rounded-lg" />
        </div>
        <Skeleton className="h-10 w-64 max-w-full rounded-lg" />
      </div>

      <TableSectionSkeleton rows={7} columns={7} />
    </div>
  );
}
