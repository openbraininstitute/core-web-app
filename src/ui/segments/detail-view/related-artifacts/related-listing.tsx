'use client';

import { type TViewVariant, ViewVariant, WorkspaceScope } from '@/constants';
import { BrowseEntityScope } from '@/features/views/listing/browse-entity';
import { detailViewGridContainerClass } from '@/ui/segments/detail-view/variant-styles';
import { useMiniDetailView } from '@/ui/segments/mini-detail-view/event';
import { cn } from '@/utils/css-class';

import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';

type TRelatedListingProps = {
  id: string;
  dataType: TExtendedEntitiesTypeDict;
  extraQueryParams: Record<string, unknown>;
  variant: TViewVariant;
};

/**
 * A related-entities listing in a detail tab. The tab is no grid naming `body`/`mini-view`, so the
 * listing brings its own for `BrowseEntityScope`'s grid-area classes.
 */
export function RelatedListing({ id, dataType, extraQueryParams, variant }: TRelatedListingProps) {
  const { mdv } = useMiniDetailView();

  return (
    <div
      className={cn('grid h-[calc(100vh-18rem)] min-h-96 gap-2 overflow-hidden', {
        "grid-cols-[minmax(0,1fr)_minmax(30rem,44rem)] [grid-template-areas:'body_mini-view']": mdv,
        "grid-cols-1 [grid-template-areas:'body']": !mdv,
      })}
    >
      <BrowseEntityScope
        id={id}
        requireMiniDetailView
        allowFilter={false}
        allowSearch={false}
        dataType={dataType}
        extraQueryParams={extraQueryParams}
        scope={WorkspaceScope.Combined}
        requireScopeSelector
        detailVariant={variant}
        contentOnInsetPanel={variant === ViewVariant.Default}
        classNames={{
          container: cn(detailViewGridContainerClass(variant), '[grid-area:body]'),
          miniView: '[grid-area:mini-view]',
        }}
        requireBrainRegion={false}
      />
    </div>
  );
}
