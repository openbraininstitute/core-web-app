import { Skeleton } from '@/ui/molecules/skeleton';
import { cn } from '@/utils/css-class';

import type { CSSProperties, ReactNode } from 'react';

const NUMBER_COLUMNS = [
  'length',
  'sections',
  'branch-points',
  'terminals',
  'order',
  'path',
] as const;
const ARBOR_ROWS = [
  { id: 'all', digits: 5 },
  { id: 'basal-1', digits: 4 },
  { id: 'basal-2', digits: 4 },
  { id: 'basal-3', digits: 3 },
  { id: 'basal-4', digits: 3 },
  { id: 'basal-5', digits: 2 },
  { id: 'basal-6', digits: 3 },
  { id: 'basal-7', digits: 2 },
  { id: 'basal-8', digits: 2 },
  { id: 'apical', digits: 4 },
  { id: 'axon', digits: 2 },
] as const;
const NEURON_ROWS = [
  'dendrites',
  'axons',
  'length',
  'sections',
  'branch-points',
  'terminals',
  'order',
  'path',
] as const;
const SPINE_BARS = [100, 55, 22, 12, 8] as const;

const Bar = ({ className, style }: { className: string; style?: CSSProperties }) => (
  <Skeleton className={cn('rounded-full bg-neutral-2/60', className)} style={style} />
);

/** The arbor table and its pickers, greyed out until the morphology is read, with `over` on top. */
export function ArborsSkeleton({ over }: { over?: ReactNode }) {
  return (
    <div className="relative flex min-h-0 flex-1 flex-col gap-3">
      <div aria-hidden className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="grid h-10 shrink-0 grid-cols-[1rem_minmax(0,2fr)_repeat(6,minmax(0,1fr))] items-center gap-4 border-neutral-2 border-b px-2">
          <span />
          <Bar className="h-2.5 w-12" />
          {NUMBER_COLUMNS.map((column) => (
            <Bar key={column} className="ml-auto h-2.5 w-3/4" />
          ))}
        </div>
        {ARBOR_ROWS.map(({ id, digits }) => (
          <div
            key={id}
            className="grid h-8 shrink-0 grid-cols-[1rem_minmax(0,2fr)_repeat(6,minmax(0,1fr))] items-center gap-4 border-neutral-1 border-b px-2"
          >
            <Skeleton className="size-3.5 rounded-sm bg-neutral-2/60" />
            <span className="flex items-center gap-2">
              <Skeleton className="size-3 shrink-0 rounded-sm bg-neutral-2" />
              <Bar className="h-2.5 w-16" />
            </span>
            {NUMBER_COLUMNS.map((column) => (
              <Bar key={column} className="ml-auto h-2.5" style={{ width: `${digits * 0.5}rem` }} />
            ))}
          </div>
        ))}
      </div>
      <div aria-hidden className="flex shrink-0 gap-3">
        <Skeleton className="h-8 w-56 rounded-full bg-neutral-2/40" />
        <Skeleton className="h-8 w-56 rounded-full bg-neutral-2/40" />
      </div>
      {over && (
        <div className="absolute inset-0 flex items-center justify-center p-4">
          <div className="rounded-lg border border-neutral-2 bg-white px-4 py-5 shadow-sm">
            {over}
          </div>
        </div>
      )}
    </div>
  );
}

/** The neuron's statistics beside its spine types, greyed out until the morphology is read. */
export function SelectionSkeleton() {
  return (
    <div aria-hidden className="@container">
      <div className="grid gap-5 @md:grid-cols-2 @2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] @md:[&>*+*]:border-neutral-2 @md:[&>*+*]:border-l @md:[&>*+*]:pl-5">
        <section className="flex min-w-0 flex-col gap-2">
          <header className="flex min-h-10 items-center justify-between border-neutral-2 border-b">
            <Bar className="h-3 w-16" />
            <Bar className="h-2.5 w-12" />
          </header>
          <Bar className="my-1 h-5 w-48" />
          <div className="grid gap-x-8 gap-y-2.5 pt-1 @sm:grid-cols-2">
            {NEURON_ROWS.map((row) => (
              <div key={row} className="flex items-center justify-between gap-3">
                <Bar className="h-2.5 w-20" />
                <Bar className="h-2.5 w-12" />
              </div>
            ))}
          </div>
        </section>
        <section className="flex min-w-0 flex-col gap-2">
          <header className="flex min-h-10 items-center justify-between border-neutral-2 border-b">
            <Bar className="h-3 w-14" />
            <Bar className="h-2.5 w-12" />
          </header>
          <Bar className="my-1 h-5 w-24" />
          <div className="grid grid-cols-[4rem_1fr_2rem] items-center gap-x-3 gap-y-2.5 pt-1">
            {SPINE_BARS.map((share) => (
              <div key={share} className="contents">
                <Bar className="h-2.5 w-14" />
                <Skeleton
                  className="h-2 rounded-r-sm bg-neutral-2"
                  style={{ width: `${share}%` }}
                />
                <Bar className="ml-auto h-2.5 w-8" />
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
