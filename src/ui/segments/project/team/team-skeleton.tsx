import { Skeleton, SkeletonLine } from '@/ui/molecules/skeleton';

const ROWS = Array.from({ length: 8 }, (_, index) => index);

export function ProjectTeamSkeleton() {
  return (
    <div
      className="flex h-full w-full flex-col gap-6 p-3"
      data-testid="project-team-skeleton"
      aria-busy="true"
    >
      <div className="flex h-full w-full flex-col pr-4 pl-8">
        <div className="flex w-full items-center justify-between px-3">
          <SkeletonLine className="h-8 text-lg" boneClassName="w-28" />
          <Skeleton className="h-10 w-50 rounded-full lg:h-12" />
        </div>
        <div className="flex min-h-0 grow flex-col overflow-hidden py-5 pr-3">
          {ROWS.map((row) => (
            <div key={row} className="flex w-full items-center justify-between gap-4 py-3 pr-4">
              <div className="flex items-center gap-4">
                <Skeleton className="size-[40px]" />
                <div className="flex flex-col">
                  <SkeletonLine className="text-xl" boneClassName="w-36" />
                  <SkeletonLine className="text-sm" boneClassName="w-48" />
                </div>
              </div>
              <SkeletonLine className="text-base" boneClassName="w-24" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
