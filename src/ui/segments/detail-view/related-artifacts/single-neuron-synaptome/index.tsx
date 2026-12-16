'use client';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { type TViewVariant, ViewVariant } from '@/constants';
import SimulationResults from '@/features/entities/single-neuron-synaptome/detail-view/simulation';
import Tabs, { Tab } from '@/ui/molecules/tabbed-page';
import { RelatedListing } from '@/ui/segments/detail-view/related-artifacts/related-listing';
import { cn } from '@/utils/css-class';

import type { ISingleNeuronSynaptome } from '@/api/entitycore/types/entities/single-neuron-synaptome';
import type { WorkspaceContext } from '@/types/common';

type Props = {
  synaptome: ISingleNeuronSynaptome;
  context: WorkspaceContext;
  variant?: TViewVariant;
};

export function RelatedEntities({ synaptome, context, variant = ViewVariant.Light }: Props) {
  return (
    <div className={cn({ 'mt-5': variant !== ViewVariant.Default })}>
      <Tabs defaultMessage="No related entities found" variant={variant}>
        <Tab label="Simulations">
          <SimulationResults modelId={synaptome.id} context={context} variant={variant} />
        </Tab>
        <Tab label="ME-model">
          <RelatedListing
            id={`related-synaptome-memodel-${synaptome.id}`}
            dataType={ExtendedEntitiesTypeDict.Memodel}
            extraQueryParams={{ id__in: [synaptome.me_model.id] }}
            variant={variant}
          />
        </Tab>
      </Tabs>
    </div>
  );
}
