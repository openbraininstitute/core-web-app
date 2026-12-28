'use client';

import {
  SPECIES_CARD_CLASS,
  SPECIES_GRID_CLASS,
} from '@/features/brain-atlas-viewer/all-species/constants';
import { FRAMED_TOOLBAR_CLASS } from '@/features/data-grid/react/molecules-theme';
import { BOX_CLASS } from '@/features/scan-config/components/shared/box-class';
import { BODY_TO_EDGE_CLASS, DataInnerLayout } from '@/ui/layouts/explore-inner-layout';
import { DataLayout } from '@/ui/layouts/explore-layout';
import { Skeleton, SkeletonLine } from '@/ui/molecules/skeleton';
import {
  GridPagerSkeleton,
  GridSkeleton,
  GridToolbarSkeleton,
} from '@/ui/molecules/skeleton/grid-skeleton';
import { TopBar } from '@/ui/molecules/top-bar';
import { cn } from '@/utils/css-class';

import type { ReactNode } from 'react';

const LINKS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const SPECIES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'] as const;

function DataMenuSkeleton({ withAtlas }: { withAtlas: boolean }) {
  return (
    <div className="-mx-2 h-full min-h-0 overflow-x-clip px-1 [grid-area:aside]">
      <div className="flex h-full flex-col">
        <div className={cn('px-1 pb-1', !withAtlas && 'pt-3')}>
          <div className="overflow-hidden rounded-3xl bg-white shadow-sm">
            {withAtlas && <div className="h-40 bg-primary-9 [@media(max-height:760px)]:h-28" />}
            <div className={cn(withAtlas && 'flex flex-col gap-2 p-2')}>
              <div
                className={cn(
                  'flex h-12.5 items-center justify-between px-4',
                  withAtlas && 'rounded-full border border-primary-9/20'
                )}
              >
                <SkeletonLine className="text-base" boneClassName="w-14" />
                <Skeleton className="size-4 rounded-full" />
              </div>
              {withAtlas && <Skeleton className="h-12.5 rounded-full" />}
            </div>
          </div>
        </div>
        <div className={cn(BOX_CLASS, 'mx-1 mt-2 flex min-h-0 flex-1 flex-col p-2')}>
          <Skeleton className="h-[44px] w-full shrink-0 rounded-full bg-gray-100" />
          <div className="mt-2 flex min-h-0 flex-1 flex-col gap-2 overflow-hidden py-1">
            {LINKS.map((link) => (
              <div
                key={link}
                className="flex h-12 shrink-0 items-center justify-between rounded-full px-6 shadow-sm"
              >
                <SkeletonLine className="text-base" boneClassName="w-32" />
                <SkeletonLine className="text-sm" boneClassName="w-16" />
              </div>
            ))}
          </div>
        </div>
        {!withAtlas && (
          <div className="shrink-0 px-1 pt-2">
            <Skeleton className="h-12 w-full rounded-full" />
          </div>
        )}
      </div>
    </div>
  );
}

function DataSkeletonFrame({ children, withAtlas }: { children: ReactNode; withAtlas: boolean }) {
  return (
    <DataLayout>
      <DataInnerLayout>
        <DataMenuSkeleton withAtlas={withAtlas} />
        {children}
      </DataInnerLayout>
    </DataLayout>
  );
}

export function DataAtlasSkeleton() {
  return (
    <DataSkeletonFrame withAtlas={false}>
      <div className={cn('min-h-0 overflow-hidden [grid-area:body]', BODY_TO_EDGE_CLASS)}>
        <div className="h-full pb-3">
          <div className="@container mr-[calc(--spacing(2.5)+5px)] grid min-h-full p-1">
            <div className={SPECIES_GRID_CLASS}>
              {SPECIES.map((species) => (
                <div key={species} className={SPECIES_CARD_CLASS}>
                  <div className="min-h-0 w-full flex-1 rounded-xl bg-primary-9" />
                  <div className="px-2 pt-2 pb-1">
                    <SkeletonLine className="text-base leading-snug" boneClassName="w-20" />
                    <SkeletonLine className="text-xs" boneClassName="w-28" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </DataSkeletonFrame>
  );
}

export function ListingSkeleton({ startClassNames }: { startClassNames: ReadonlyArray<string> }) {
  return (
    <div className="flex h-full min-h-0 w-full flex-col [grid-area:body]">
      <GridToolbarSkeleton className={FRAMED_TOOLBAR_CLASS} startClassNames={startClassNames} />
      <div className={cn(BOX_CLASS, 'flex min-h-0 flex-1 flex-col overflow-hidden')}>
        <GridSkeleton className="min-h-0 flex-1" rows={6} rowClassName="h-[118px]" />
        <GridPagerSkeleton />
      </div>
    </div>
  );
}

export function DataBrowseSkeleton() {
  return (
    <DataSkeletonFrame withAtlas>
      <ListingSkeleton startClassNames={['w-35', 'w-10']} />
    </DataSkeletonFrame>
  );
}

export function DataViewSkeleton() {
  return (
    <div className="ml-5 flex h-full min-h-0 flex-col" aria-busy="true">
      <TopBar
        start={<SkeletonLine className="text-base" boneClassName="w-80" />}
        end={<Skeleton className="mr-3 size-6 rounded-full" />}
      />
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-neutral-2 bg-white">
        <div className="flex min-h-0 flex-1 gap-3 overflow-hidden pt-3">
          <div className="flex w-1/5 shrink-0 flex-col bg-white pl-3.5">
            <Skeleton className="h-12 w-full rounded-full" />
            <div className="mt-6 flex flex-col gap-2 px-4">
              <Skeleton className="h-12 w-full rounded-full bg-gray-100" />
              <Skeleton className="h-12 w-full rounded-full bg-gray-100" />
              <Skeleton className="h-12 w-full rounded-full bg-gray-100" />
            </div>
          </div>
          <div className="min-h-0 w-4/5 px-2 pb-2">
            <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-neutral-2 bg-primary-9 p-10 pt-4 pb-10">
              <SkeletonLine className="text-2xl" boneClassName="w-1/3 bg-white/20" />
              <SkeletonLine
                className="mt-2 mb-4 text-base leading-6"
                boneClassName="w-1/2 bg-white/20"
              />
              <Skeleton className="min-h-0 w-full flex-1 rounded-2xl bg-white/10" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SimulationViewSkeleton() {
  return (
    <div className="ml-5 flex h-full min-h-0 flex-col" aria-busy="true">
      <TopBar
        start={<SkeletonLine className="text-base" boneClassName="w-80" />}
        end={<Skeleton className="mr-3 size-6 rounded-full" />}
      />
      <div className="flex min-h-0 flex-1 overflow-hidden rounded-md border border-neutral-2 pt-3">
        <div className="flex w-1/5 shrink-0 flex-col gap-3 pl-5">
          <Skeleton className="h-12 w-full rounded-full" />
          <Skeleton className="h-12 w-full rounded-full bg-gray-100" />
          <Skeleton className="h-12 w-full rounded-full bg-gray-100" />
        </div>
        <div className="flex w-4/5 flex-col p-10 pt-0">
          <SkeletonLine className="text-base" boneClassName="w-12" />
          <SkeletonLine className="mb-4 text-2xl" boneClassName="w-1/3" />
          <Skeleton className="min-h-0 w-full flex-1 rounded-2xl bg-gray-100" />
        </div>
      </div>
    </div>
  );
}
