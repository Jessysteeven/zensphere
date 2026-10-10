import { Skeleton } from '@/components/ui/Skeleton';
import { Card, CardContent } from '@/components/ui/card';
import { PageHeaderSkeleton } from './PageHeaderSkeleton';
import { TableSectionSkeleton } from './TableSectionSkeleton';

export function LeavesPageSkeleton() {
  return (
    <div aria-busy="true">
      <PageHeaderSkeleton />

      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Card key={i} className="border-slate-200 shadow-sm">
            <CardContent className="flex items-center justify-between p-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Skeleton className="size-7 rounded-lg" />
                  <Skeleton className="h-4 w-24" />
                </div>
                <Skeleton className="h-3 w-32" />
              </div>
              <Skeleton className="h-8 w-12" />
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mb-5 flex items-center gap-1.5">
        <Skeleton className="h-9 w-28 rounded-lg" />
        <Skeleton className="h-9 w-32 rounded-lg" />
      </div>

      <TableSectionSkeleton rows={5} columns={6} />
    </div>
  );
}
