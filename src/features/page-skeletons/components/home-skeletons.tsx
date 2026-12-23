'use client';

import { ProjectInnerLayout } from '@/ui/layouts/project-inner-layout';
import { Skeleton, SkeletonLine } from '@/ui/molecules/skeleton';
import { ProjectCardSkeletonShimmer } from '@/ui/segments/project/banner/banner-skeleton';
import { cn } from '@/utils/css-class';

import type { ReactNode } from 'react';

const MENU_BONES = ['w-20', 'w-24', 'w-16', 'w-18'] as const;

export function HomeSkeletonFrame({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <ProjectInnerLayout>
      <div className="w-full pl-3 [grid-area:aside]">
        <div className="flex w-full flex-col gap-2">
          <ProjectCardSkeletonShimmer />
          <div className="flex w-full flex-col items-center justify-center gap-2">
            {MENU_BONES.map((bone) => (
              <div
                key={bone}
                className="w-full rounded-full bg-white px-4 py-3 text-base shadow-sm xl:px-6 xl:text-lg"
              >
                <SkeletonLine boneClassName={bone} />
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="secondary-scrollbar w-full overflow-y-auto pr-(--page-gutter) pb-3 [grid-area:main]">
        <div className={cn('h-full', className)}>{children}</div>
      </div>
    </ProjectInnerLayout>
  );
}

export function BackButtonSkeleton() {
  return (
    <div className="mb-5 flex w-full items-center gap-0.5 pb-2">
      <Skeleton className="size-10 rounded-full" />
      <SkeletonLine className="ml-3 text-lg" boneClassName="w-52" />
    </div>
  );
}

const TUTORIAL_CARDS = ['a', 'b', 'c', 'd'] as const;

export function TutorialsSkeleton() {
  return (
    <section>
      <BackButtonSkeleton />
      <Skeleton className="h-[522.19px] w-full rounded-xl" />
      <div className="@container my-6 flex w-full flex-col">
        <div className="mb-2 flex w-full items-center justify-between px-2">
          <SkeletonLine className="text-xl" boneClassName="w-36" />
          <Skeleton className="h-9 w-56 rounded-full" />
        </div>
        <SkeletonLine className="mb-3 px-2 text-lg" boneClassName="w-16" />
        <div className="grid w-full grid-cols-1 gap-1.5 @md:grid-cols-2 @3xl:grid-cols-3 @5xl:grid-cols-4">
          {TUTORIAL_CARDS.map((card) => (
            <Skeleton key={card} className="aspect-4/3 w-full rounded-xl" />
          ))}
        </div>
      </div>
    </section>
  );
}

export function AssistantSetupSkeleton() {
  return (
    <section>
      <BackButtonSkeleton />
      <div className="flex max-w-5xl flex-col gap-8 pb-16">
        <div className="flex flex-col gap-3">
          <div className="flex flex-row items-center gap-3">
            <Skeleton className="size-11 rounded-full" />
            <SkeletonLine className="text-3xl" boneClassName="w-72" />
          </div>
          <div className="max-w-3xl text-base leading-relaxed">
            <SkeletonLine boneClassName="w-full" />
            <SkeletonLine boneClassName="w-11/12" />
            <SkeletonLine boneClassName="w-1/3" />
          </div>
          <SkeletonLine className="text-sm" boneClassName="w-96" />
        </div>
        <div className="grid grid-cols-1 gap-5 border-t border-neutral-200 pt-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div className="flex flex-col gap-3">
            <div className="flex flex-row items-center gap-3">
              <Skeleton className="size-7 rounded-full" />
              <SkeletonLine className="text-lg" boneClassName="w-40" />
            </div>
            <div className="text-sm leading-relaxed">
              <SkeletonLine boneClassName="w-full" />
              <SkeletonLine boneClassName="w-4/5" />
            </div>
          </div>
          <Skeleton className="aspect-video w-full rounded-xl" />
        </div>
      </div>
    </section>
  );
}
