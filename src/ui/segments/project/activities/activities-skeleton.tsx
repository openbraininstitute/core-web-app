import {
  GridSkeleton,
  SelectorPillSkeleton,
} from '@/features/page-skeletons/components/grid-skeleton';
import { SkeletonLine } from '@/ui/molecules/skeleton';

export function ActivitiesSkeleton() {
  return (
    <div
      className="flex h-full w-full flex-col overflow-hidden rounded-2xl border border-gray-200 p-4 shadow-xs"
      data-testid="project-activities-skeleton"
      aria-busy="true"
    >
      <div className="flex w-full flex-col items-start justify-start gap-1.5 lg:flex-row lg:gap-5 xl:items-center xl:gap-10">
        <SkeletonLine className="grow text-xl" boneClassName="w-36" />
        <SelectorPillSkeleton />
      </div>
      <GridSkeleton className="mt-5" columns={4} rows={12} />
    </div>
  );
}
