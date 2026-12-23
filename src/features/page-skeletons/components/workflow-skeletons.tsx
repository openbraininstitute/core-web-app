'use client';

import dynamic from 'next/dynamic';

import { PAGE_INSET_CLASS } from '@/features/scan-config/components/shared/box-class';
import { ScanConfigTopBarProvider } from '@/features/scan-config/components/top-bar/context';
import { Card } from '@/ui/molecules/card';
import { Skeleton, SkeletonLine } from '@/ui/molecules/skeleton';
import {
  GridPagerSkeleton,
  GridSkeleton,
  GridToolbarSkeleton,
} from '@/ui/molecules/skeleton/grid-skeleton';
import { TopBar } from '@/ui/molecules/top-bar';
import { EmDatasetCardsSkeleton } from '@/ui/segments/workflows/browse/prerequisite/em-dataset-cards-skeleton';
import { cn } from '@/utils/css-class';

import type { ComponentProps } from 'react';

const ScanConfigSkeleton = dynamic(
  () => import('@/features/scan-config/components/skeletons/full-page'),
  { loading: () => <Skeleton className="h-full w-full rounded-2xl" /> }
);

const CATEGORY_BONES = ['w-14', 'w-22', 'w-20', 'w-32', 'w-24'] as const;

export function WorkflowsHomeSkeleton() {
  return (
    <div className="mr-0 ml-3 flex h-full max-h-[calc(100vh-6rem)] flex-col gap-2.5">
      <div className="mr-1 rounded-2xl border border-neutral-2 px-5">
        <div className="overflow-hidden py-2">
          <SkeletonLine className="mb-1 text-lg" boneClassName="w-20" />
          <div className="-ml-4 flex items-stretch">
            {CATEGORY_BONES.map((bone) => (
              <div
                key={bone}
                className="shrink-0 basis-1/2 py-2 pl-4 md:basis-1/3 lg:basis-1/5 2xl:basis-1/6"
              >
                <Card className="border-white bg-white px-4 py-2">
                  <SkeletonLine className="text-2xl" boneClassName={bone} />
                  <SkeletonLine className="self-end px-4 py-1 text-sm" boneClassName="w-10" />
                </Card>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="mr-1 flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-neutral-2 px-5">
        <GridToolbarSkeleton withSelector />
        <GridSkeleton className="min-h-0 flex-1" columns={6} rows={14} />
        <GridPagerSkeleton />
      </div>
    </div>
  );
}

export function WorkflowNewSkeleton({ withDatasetStep }: { withDatasetStep: boolean }) {
  return (
    <div className="mx-2 flex h-full min-h-0 w-[calc(100%-10px)] flex-col overflow-hidden">
      <TopBar start={<SkeletonLine className="text-base" boneClassName="w-72" />} />
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-neutral-2 bg-background px-3 py-2">
        {withDatasetStep ? (
          <EmDatasetCardsSkeleton />
        ) : (
          <>
            <GridToolbarSkeleton />
            <GridSkeleton
              className="min-h-0 flex-1"
              columns={7}
              rows={6}
              rowClassName="h-[118px]"
            />
            <GridPagerSkeleton />
          </>
        )}
      </div>
    </div>
  );
}

export function WorkflowConfigureSkeleton({
  activity,
  resultsTab,
}: Pick<ComponentProps<typeof ScanConfigSkeleton>, 'activity' | 'resultsTab'>) {
  return (
    <div className={cn(PAGE_INSET_CLASS, 'h-full min-h-0')}>
      <ScanConfigTopBarProvider
        start={<SkeletonLine className="h-10 text-base" boneClassName="w-40" />}
      >
        <ScanConfigSkeleton activity={activity} resultsTab={resultsTab} />
      </ScanConfigTopBarProvider>
    </div>
  );
}

export function WorkflowPanelsSkeleton({ withTabs }: { withTabs: boolean }) {
  return (
    <div
      className={cn(
        'ml-2 flex h-full max-h-[calc(100vh-4rem)] flex-col gap-7 overflow-hidden rounded-2xl border border-neutral-2 bg-background py-4',
        withTabs ? 'px-2' : 'px-4'
      )}
    >
      {withTabs && <Skeleton className="h-10 w-90 shrink-0 rounded-full" />}
      <div className="grid min-h-0 flex-1 grid-cols-[24rem_1fr] gap-4">
        <div className={cn('flex flex-col gap-2', !withTabs && 'px-2')}>
          <SkeletonLine className="ml-4" boneClassName="w-12" />
          <Skeleton className="h-12 w-full rounded-full" />
          <SkeletonLine className="ml-4" boneClassName="w-20" />
          <Skeleton className="h-12 w-full rounded-full" />
          <Skeleton className="h-12 w-full rounded-full" />
        </div>
        <Skeleton className="h-full w-full rounded-2xl" />
      </div>
    </div>
  );
}
