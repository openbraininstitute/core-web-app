import { Skeleton, SkeletonLine } from '@/ui/molecules/skeleton';

const CARDS = ['a', 'b', 'c'] as const;

function GetStartedCardSkeleton() {
  return (
    <div className="flex h-full flex-col gap-3 rounded-xl border border-neutral-300 p-5">
      <SkeletonLine className="shrink-0 text-3xl" boneClassName="w-24" />
      <div className="shrink-0 text-sm leading-normal">
        <SkeletonLine boneClassName="w-full" />
        <SkeletonLine boneClassName="w-11/12" />
        <SkeletonLine boneClassName="w-3/5" />
      </div>
      <Skeleton className="aspect-video w-full shrink-0 rounded-lg" />
      <div className="shrink-0 rounded-[60px] border-2 border-white/20 bg-gray-200 px-6 py-2.5 text-xl">
        <SkeletonLine boneClassName="w-28 bg-gray-300" />
      </div>
      <ul className="flex shrink-0 flex-col">
        {[0, 1, 2, 3].map((idx) => (
          <li key={idx}>
            {idx > 0 && <div className="bg-neutral-300 my-0 h-px" />}
            <div className="flex items-center justify-between py-2.5 text-sm">
              <SkeletonLine className="w-full" boneClassName="w-3/4" />
              <Skeleton className="size-4 shrink-0" />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function GetStartedCardsSkeleton() {
  return (
    <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {CARDS.map((card) => (
        <GetStartedCardSkeleton key={card} />
      ))}
    </section>
  );
}

function AiAssistantsSkeleton() {
  return (
    <section className="flex shrink-0 flex-col gap-4">
      <div className="flex flex-col gap-2">
        <SkeletonLine className="text-2xl" boneClassName="w-72" />
        <SkeletonLine className="text-base" boneClassName="w-1/2" />
      </div>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
        {CARDS.map((card) => (
          <div
            key={card}
            className="flex h-full flex-col gap-3 rounded-lg border border-neutral-200 p-4"
          >
            <div className="flex flex-row items-center gap-3">
              <Skeleton className="size-9 shrink-0 rounded-full" />
              <SkeletonLine className="text-base" boneClassName="w-28" />
              <Skeleton className="ml-auto h-5 w-16 rounded-full" />
            </div>
            <div className="text-sm leading-normal">
              <SkeletonLine boneClassName="w-full" />
              <SkeletonLine boneClassName="w-3/5" />
            </div>
            <div className="mt-auto rounded-full border border-neutral-300 px-3 py-2 text-xs">
              <SkeletonLine boneClassName="w-28" />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function GetStartedSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <GetStartedCardsSkeleton />
      <AiAssistantsSkeleton />
    </div>
  );
}
