import { listBox } from '@/features/learn/helpers';
import { ListingSkeleton } from '@/features/page-skeletons/components/data-skeletons';
import { BOX_CLASS } from '@/features/scan-config/components/shared/box-class';
import { ReportsLayout } from '@/ui/layouts/reports-layout';
import { Skeleton, SkeletonLine } from '@/ui/molecules/skeleton';
import { cn } from '@/utils/css-class';

import type { ReactNode } from 'react';

const THREE = ['a', 'b', 'c'] as const;
const TERMS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l'] as const;
const NOTEBOOK_ACTIONS = ['copy-id', 'download', 'readme', 'run'] as const;
const NOTEBOOK_FIELDS = ['description', 'scale', 'contributors', 'institutions', 'date'] as const;

export function NotebooksSkeleton() {
  return (
    <div className="no-scrollbar h-full w-full overflow-hidden bg-background pr-1">
      <div className="flex min-h-full flex-col gap-3 px-2 pt-2 pb-4 md:mx-2 md:ml-3 md:grid md:h-full md:max-h-[calc(100vh-6rem)] md:min-h-0 md:w-[calc(100%-10px)] md:grid-cols-[364px_1fr] md:grid-rows-[minmax(0,1fr)] md:gap-4 md:px-2 md:py-0 md:[grid-template-areas:'aside_body']">
        <div className={cn(BOX_CLASS, 'flex shrink-0 flex-col p-3 md:h-full md:[grid-area:aside]')}>
          <div className="flex w-full flex-row gap-2 *:min-w-0 *:flex-1 md:flex-col md:py-2 md:*:flex-none">
            <Skeleton className="h-12 w-full rounded-full" />
            <Skeleton className="h-12 w-full rounded-full bg-gray-100" />
          </div>
        </div>
        <div className="flex h-[70vh] min-h-0 flex-col md:contents">
          <ListingSkeleton startClassNames={['w-26', 'w-48']} />
        </div>
      </div>
    </div>
  );
}

export function NotebookViewSkeleton() {
  return (
    <div className="relative ml-5 flex h-full flex-col overflow-hidden rounded-2xl border border-neutral-2 bg-background">
      <div className="flex w-full items-center justify-between px-5 pt-4">
        <SkeletonLine className="text-base" boneClassName="w-48" />
        <Skeleton className="mr-1 size-8 rounded-full" />
      </div>
      <div className="flex h-full max-h-[calc(100%-3.5rem)] min-h-0 gap-3 overflow-hidden pt-2">
        <div className="flex w-1/5 shrink-0 flex-col gap-2 px-3">
          {NOTEBOOK_ACTIONS.map((action) => (
            <Skeleton key={action} className="h-12 w-full rounded-full" />
          ))}
        </div>
        <div className="min-h-0 w-4/5 pr-3">
          <SkeletonLine className="text-base" boneClassName="w-12" />
          <SkeletonLine className="mb-4 text-2xl" boneClassName="w-1/3" />
          <div className="px-1">
            <div className="mb-6 grid grid-cols-3 gap-x-12 gap-y-8 rounded-lg border border-neutral-2 p-6">
              {NOTEBOOK_FIELDS.map((field) => (
                <div key={field} className="text-base first:col-span-2">
                  <SkeletonLine boneClassName="w-24" />
                  <SkeletonLine boneClassName="w-2/3" />
                </div>
              ))}
            </div>
            <Skeleton className="h-screen w-full" />
          </div>
        </div>
      </div>
    </div>
  );
}

function ReportsFrame({ menu, children }: { menu: ReactNode; children: ReactNode }) {
  return (
    <ReportsLayout>
      <div className="mx-2 grid h-full w-[calc(100%-10px)] grid-cols-[1fr_3fr] content-start gap-4 overflow-hidden rounded-2xl border border-neutral-2 bg-background p-5">
        {menu}
        <div className="w-full pr-3">{children}</div>
      </div>
    </ReportsLayout>
  );
}

export function ReportsSkeleton() {
  return (
    <ReportsFrame menu={<Skeleton className="h-13 w-full rounded-full" />}>
      <div className="mb-8">
        <SkeletonLine className="text-3xl" boneClassName="w-60" />
        <SkeletonLine className="mt-2 text-base" boneClassName="w-1/2" />
      </div>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {THREE.map((card) => (
          <div
            key={card}
            className="flex flex-col overflow-hidden rounded-lg border border-neutral-2 bg-white"
          >
            <Skeleton className="h-48 w-full rounded-none" />
            <div className="flex flex-col p-6">
              <SkeletonLine className="mb-3 text-4xl" boneClassName="w-2/3" />
              <div className="text-base leading-normal">
                <SkeletonLine boneClassName="w-full" />
                <SkeletonLine boneClassName="w-11/12" />
                <SkeletonLine boneClassName="w-4/5" />
              </div>
              <div className="my-4 h-px w-full bg-gray-200" />
              <SkeletonLine className="text-base" boneClassName="w-1/2" />
            </div>
          </div>
        ))}
      </div>
    </ReportsFrame>
  );
}

export function ShowcaseSkeleton() {
  return (
    <ReportsFrame
      menu={
        <div className="flex flex-col gap-2">
          {THREE.map((section) => (
            <Skeleton key={section} className="h-13 w-full rounded-full" />
          ))}
        </div>
      }
    >
      <div className="mx-auto max-w-7xl">
        <Skeleton className="h-57 w-full rounded-lg" />
        <SkeletonLine className="mt-8 text-[40px]" boneClassName="w-50" />
        <div className="text-[18px] leading-[1.6]">
          <SkeletonLine boneClassName="w-full" />
          <SkeletonLine boneClassName="w-11/12" />
          <SkeletonLine boneClassName="w-4/5" />
        </div>
      </div>
    </ReportsFrame>
  );
}

function HexagonsSkeleton({ className }: { className: string }) {
  return (
    <div className={cn('flex shrink-0 items-start gap-2 px-1', className)}>
      {THREE.map((hex) => (
        <Skeleton
          key={hex}
          className="aspect-[0.866] rounded-none [clip-path:polygon(50%_0,100%_25%,100%_75%,50%_100%,0_75%,0_25%)]"
        />
      ))}
    </div>
  );
}

export function LearnSkeleton() {
  return (
    <div className="mx-3 flex h-full min-h-0 flex-col md:max-lg:h-auto">
      <div className="flex min-h-0 flex-1 flex-col gap-[18px] lg:grid lg:grid-cols-[min(514px,42%)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)] lg:gap-x-[24px]">
        <div className="relative flex min-h-0 w-full min-w-0 flex-col gap-[8px] max-md:flex-1">
          <HexagonsSkeleton className="-mt-3 pt-3 pb-2 max-md:hidden [&>*]:w-[100px]" />
          <div className={cn(listBox().box, 'overflow-hidden md:max-lg:min-h-screen')}>
            <div className="flex h-[38px] shrink-0 items-center rounded-full border border-rule bg-white px-[14px]">
              <SkeletonLine className="text-[13px]" boneClassName="w-52" />
            </div>
            <div className="flex h-[28px] shrink-0 items-center gap-[6px]">
              <Skeleton className="h-[23px] w-[50px] rounded-full" />
              <Skeleton className="h-[23px] w-[60px] rounded-full" />
              <Skeleton className="h-[23px] w-[70px] rounded-full" />
            </div>
            <div className="flex flex-col gap-[6px]">
              <SkeletonLine className="px-1 text-[11px]" boneClassName="w-3" />
              {TERMS.map((term) => (
                <div
                  key={term}
                  className="flex h-[50px] shrink-0 flex-col justify-center rounded-lg bg-white px-[14px]"
                >
                  <SkeletonLine className="text-[13px]" boneClassName="w-28" />
                  <SkeletonLine className="text-[11px]" boneClassName="w-11/12" />
                </div>
              ))}
            </div>
          </div>
          <HexagonsSkeleton className="mt-5 md:hidden [&>*]:w-[74px]" />
        </div>
        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col max-md:hidden">
          <div className={cn(BOX_CLASS, 'min-h-0 w-full flex-1 px-[40px] pt-[24px]')}>
            <div className="flex max-w-[760px] flex-col gap-4">
              <SkeletonLine className="text-3xl" boneClassName="w-1/2" />
              <SkeletonLine className="text-sm" boneClassName="w-1/3" />
              <div className="text-base">
                <SkeletonLine boneClassName="w-full" />
                <SkeletonLine boneClassName="w-11/12" />
                <SkeletonLine boneClassName="w-3/5" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
