import { Skeleton, SkeletonLine } from '@/ui/molecules/skeleton';

export function ProjectCardSkeletonShimmer() {
  return (
    <div className="w-full overflow-hidden rounded-2xl border border-neutral-2">
      <div className="flex min-h-44 w-full flex-col gap-1.5 p-4">
        <div className="flex items-start justify-between">
          <SkeletonLine
            className="w-full text-lg leading-tight lg:text-xl 2xl:text-3xl"
            boneClassName="w-3/5"
          />
          <Skeleton className="size-6 shrink-0 rounded-full lg:size-7! 2xl:size-9!" />
        </div>
        <div className="flex flex-col text-base leading-6 2xl:text-lg">
          <SkeletonLine boneClassName="w-full" />
          <SkeletonLine boneClassName="w-11/12" />
          <SkeletonLine boneClassName="w-1/2" />
        </div>
      </div>
    </div>
  );
}
