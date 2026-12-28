import { Skeleton } from "@/components/ui/skeleton";

export function StudioSkeleton() {
  return (
    <div aria-busy="true" className="space-y-4">
      <Skeleton className="h-9 w-48" />
      <Skeleton className="h-12 w-full" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-24 rounded-lg" />
        ))}
      </div>
      <Skeleton className="h-64 w-full rounded-lg" />
    </div>
  );
}
