import { Skeleton } from '@/components/ui/Skeleton';

export default function ChatLoading() {
  return (
    <div className="flex h-[calc(100vh-9rem)] flex-col">
      <div className="mb-4">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="mt-2 h-4 w-72 max-w-full" />
      </div>
      <div className="flex flex-1 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="hidden w-80 shrink-0 flex-col border-r border-slate-100 lg:flex">
          <div className="space-y-2 p-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="size-11 shrink-0 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-2/3" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="flex flex-1 items-center justify-center">
          <Skeleton className="size-14 rounded-full" />
        </div>
      </div>
    </div>
  );
}