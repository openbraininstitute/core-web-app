'use client';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { type TViewVariant, ViewVariant } from '@/constants';
import Tabs, { Tab } from '@/ui/molecules/tabbed-page';
import { RelatedListing } from '@/ui/segments/detail-view/related-artifacts/related-listing';
import { cn } from '@/utils/css-class';

import type { ICellMorphology } from '@/api/entitycore/types/entities/cell-morphology';

type Props = {
  morphology: ICellMorphology;
  variant?: TViewVariant;
};

export function RelatedEntities({ morphology, variant = ViewVariant.Light }: Props) {
  return (
    <div className={cn({ 'mt-5': variant !== ViewVariant.Default })}>
      <Tabs defaultMessage="No related entities found" variant={variant}>
        <Tab label="ME-models">
          <RelatedListing
            id={`related-morphology-memodel-${morphology.id}`}
            dataType={ExtendedEntitiesTypeDict.Memodel}
            extraQueryParams={{ morphology__id: morphology.id }}
            variant={variant}
          />
        </Tab>
      </Tabs>
    </div>
  );
}
