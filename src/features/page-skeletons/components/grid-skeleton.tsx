import { Skeleton, SkeletonLine } from '@/ui/molecules/skeleton';
import { cn } from '@/utils/css-class';

const range = (length: number) => Array.from({ length }, (_, index) => index);

export function GridSkeleton({
  columns = 5,
  rows,
  rowClassName = 'h-[44px]',
  className,
}: {
  columns?: number;
  rows: number;
  rowClassName?: string;
  className?: string;
}) {
  return (
    <div className={cn('w-full overflow-hidden', className)}>
      <div className="flex h-[49px] items-center gap-4 border-b border-neutral-2/60 px-3">
        {range(columns).map((column) => (
          <SkeletonLine key={column} className="flex-1 text-sm" boneClassName="w-20" />
        ))}
      </div>
      {range(rows).map((row) => (
        <div
          key={row}
          className={cn('flex items-center gap-4 border-b border-neutral-2/40 px-3', rowClassName)}
        >
          {range(columns).map((column) => (
            <SkeletonLine
              key={column}
              className="flex-1 text-sm"
              boneClassName={column % 2 === 0 ? 'w-3/5' : 'w-2/5'}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function SelectorPillSkeleton() {
  return (
    <div className="h-15 w-full max-w-[364px] p-2">
      <Skeleton className="h-full w-full rounded-full" />
    </div>
  );
}

export function GridToolbarSkeleton({
  className,
  startClassNames = [],
  withSelector = false,
}: {
  className?: string;
  startClassNames?: ReadonlyArray<string>;
  withSelector?: boolean;
}) {
  return (
    <div className={cn('flex w-full flex-wrap items-center gap-2 px-1 py-2', className)}>
      {withSelector && <SelectorPillSkeleton />}
      {startClassNames.map((start) => (
        <Skeleton key={start} className={cn('h-[37px] rounded-full', start)} />
      ))}
      <div className="ml-auto flex shrink-0 items-center gap-2">
        <Skeleton className="size-[37px] rounded-full" />
        <Skeleton className="size-[37px] rounded-full" />
        <Skeleton className="size-[37px] rounded-full" />
      </div>
    </div>
  );
}

export function GridPagerSkeleton() {
  return (
    <div className="flex h-[47px] shrink-0 items-center justify-center">
      <Skeleton className="h-8 w-64 rounded-full" />
    </div>
  );
}
