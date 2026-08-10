import { Skeleton } from '@/components/ui/Skeleton';
import { Card, CardContent } from '@/components/ui/card';

export interface TableSectionSkeletonProps {
  rows?: number;
  columns?: number;
  className?: string;
}

export function TableSectionSkeleton({
  rows = 5,
  columns = 6,
  className,
}: TableSectionSkeletonProps) {
  return (
    <Card className={`border-slate-200 shadow-sm ${className ?? ''}`} aria-busy="true">
      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-left">
                {Array.from({ length: columns }).map((_, i) => (
                  <th key={i} className="px-4 py-3">
                    <Skeleton className="h-3 w-16" />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {Array.from({ length: rows }).map((_, row) => (
                <tr key={row}>
                  {Array.from({ length: columns }).map((_, col) => (
                    <td key={col} className="px-4 py-3">
                      <Skeleton className={col === 0 ? 'h-4 w-24' : 'h-4 w-14'} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
