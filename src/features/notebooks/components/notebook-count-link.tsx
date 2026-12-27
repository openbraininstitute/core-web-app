'use client';

import { WarningOutlined } from '@ant-design/icons';

import { useNotebookCount } from '@/features/notebooks/hooks/use-notebook-count';
import { Button } from '@/ui/molecules/button';
import { HoverPrefetchLink } from '@/ui/molecules/hover-prefetch-link';
import { Skeleton } from '@/ui/molecules/skeleton';
import { cn } from '@/utils/css-class';

import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { TWorkspaceScope } from '@/constants';

export function NotebookCountLink({
  title,
  extendedType,
  href,
  scope,
  isActive,
}: {
  title: string;
  extendedType: TExtendedEntitiesTypeDict;
  href: string;
  scope: TWorkspaceScope;
  isActive: boolean;
}) {
  const { filtered, total, isLoading, isError } = useNotebookCount({
    extendedType,
    scope,
    isActive,
  });

  return (
    <Button
      asChild
      rounded
      variant="outline"
      size="lg"
      active={isActive}
      data-testid={`notebook-count-link-${extendedType}`}
      className={cn(
        'group h-auto w-full shrink grow border-none py-3 text-base',
        !isActive && 'bg-white shadow-none ring-1 ring-primary-9/10 ring-inset'
      )}
    >
      <HoverPrefetchLink href={href} className="flex! w-full items-center justify-between!">
        <span className="font-bold text-current">{title}</span>
        <span
          data-testid={`notebook-count-${extendedType}`}
          data-active={isActive}
          data-count={filtered ?? undefined}
          data-total={total ?? undefined}
          className={cn('text-neutral-4 group-hover:text-label text-sm font-light', {
            'font-bold text-white': isActive,
          })}
        >
          {isError ? (
            // as `BrowseLink`: a failed count must not read as "0 of n"
            <WarningOutlined className="text-warning" />
          ) : isLoading ? (
            <span className="flex items-center justify-center gap-1">
              <Skeleton className="h-3 w-5 rounded-full" />
              <span className="text-neutral-2 font-light">of</span>
              <Skeleton className="h-3 w-5 rounded-full" />
            </span>
          ) : (
            <span className="flex items-center justify-center gap-1">
              <span className="font-bold">{filtered ?? 0}</span>
              <span className="font-light">of</span>
              <span className="font-bold">{total ?? 0}</span>
            </span>
          )}
        </span>
      </HoverPrefetchLink>
    </Button>
  );
}
