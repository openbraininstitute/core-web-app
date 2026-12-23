import { GridSkeleton } from '@/features/page-skeletons/components/grid-skeleton';
import { Card, CardContent } from '@/ui/molecules/card';
import { Skeleton, SkeletonLine } from '@/ui/molecules/skeleton';

export function CreditsSkeleton() {
  return (
    <div
      className="flex flex-col gap-6 px-0 pr-1"
      data-testid="project-credits-skeleton"
      aria-busy="true"
    >
      <Card shadowless>
        <CardContent className="flex items-center justify-between">
          <div className="flex flex-col gap-1.5">
            <SkeletonLine boneClassName="w-24" />
            <SkeletonLine className="text-xl" boneClassName="w-20" />
          </div>
          <div className="flex items-center gap-3">
            <Skeleton className="h-10 w-28 rounded-full" />
            <Skeleton className="h-10 w-30 rounded-full" />
            <Skeleton className="h-10 w-36 rounded-full" />
          </div>
        </CardContent>
      </Card>
      <div className="mb-4 flex w-full flex-col items-start gap-2">
        <SkeletonLine className="text-xl" boneClassName="w-20" />
        <Card shadowless className="w-full">
          <CardContent>
            <GridSkeleton rows={10} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
