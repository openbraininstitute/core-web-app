import { Card, CardContent } from '@/ui/molecules/card';
import { Skeleton, SkeletonLine } from '@/ui/molecules/skeleton';

function QuickAccessCardSkeleton() {
  return (
    <Card className="relative min-h-80 w-full overflow-hidden border-none bg-white pt-0 shadow-[12px_12px_20px_0px_rgba(0,0,0,0.058)]">
      <div className="absolute top-0 left-0 z-0 h-50 w-full p-3">
        <Skeleton className="h-full w-full" />
      </div>
      <div className="relative z-10 flex -translate-x-3 translate-y-3 justify-end px-3 pt-3">
        <div className="rounded-full border border-neutral-2 bg-white px-5 py-1.5 text-sm 2xl:text-base">
          <SkeletonLine boneClassName="w-16" />
        </div>
      </div>
      <CardContent className="relative z-10 mt-[170px]">
        <SkeletonLine className="text-xs" boneClassName="w-10" />
        <SkeletonLine className="mb-1 text-xl leading-tight" boneClassName="w-1/2" />
        <SkeletonLine className="text-sm" boneClassName="w-full" />
        <SkeletonLine className="text-sm" boneClassName="w-4/5" />
      </CardContent>
    </Card>
  );
}

export function QuickAccessSkeleton() {
  return (
    <section
      className="mt-2 mb-10 grid w-full grid-cols-1 items-stretch gap-2.5 md:grid-cols-2 xl:grid-cols-3"
      data-testid="quick-access-skeleton"
      aria-busy="true"
    >
      <QuickAccessCardSkeleton />
      <QuickAccessCardSkeleton />
      <QuickAccessCardSkeleton />
    </section>
  );
}
