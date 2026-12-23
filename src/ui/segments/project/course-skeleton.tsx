import { GridSkeleton } from '@/features/page-skeletons/components/grid-skeleton';
import { Skeleton, SkeletonLine } from '@/ui/molecules/skeleton';

const DATES = ['start', 'period', 'end'] as const;

export function CourseSkeleton() {
  return (
    <div className="p-6" data-testid="course-skeleton" aria-busy="true">
      <SkeletonLine className="mb-8 text-2xl" boneClassName="w-56" />
      <div className="mb-8 rounded-lg border border-gray-200 bg-gray-50 p-6">
        <SkeletonLine className="mb-4 text-lg" boneClassName="w-64" />
        <div className="grid grid-cols-3 gap-6">
          {DATES.map((date) => (
            <div key={date}>
              <SkeletonLine className="text-sm" boneClassName="w-24" />
              <SkeletonLine className="mt-1 text-base" boneClassName="w-28" />
            </div>
          ))}
        </div>
      </div>
      <div className="mb-8">
        <div className="mb-4 flex items-center justify-between">
          <SkeletonLine className="text-xl" boneClassName="w-16" />
          <Skeleton className="h-10 w-28" />
        </div>
        <SkeletonLine className="text-3xl" boneClassName="w-20" />
      </div>
      <SkeletonLine className="mb-4 text-xl" boneClassName="w-40" />
      <GridSkeleton className="rounded-lg border border-gray-200" columns={8} rows={6} />
    </div>
  );
}
