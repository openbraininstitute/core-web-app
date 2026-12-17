'use client';

import { DerivationTypeDictionary } from '@/api/entitycore/types/entities/derivation';
import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { type TViewVariant, ViewVariant } from '@/constants';
import { ExemplarTraces } from '@/features/entities/e-model/detail-view/exemplar-traces';
import Tabs, { Tab } from '@/ui/molecules/tabbed-page';
import { RelatedListing } from '@/ui/segments/detail-view/related-artifacts/related-listing';
import { cn } from '@/utils/css-class';

import type { IEModel } from '@/api/entitycore/types/entities/e-model';

type Props = {
  emodel: IEModel;
  variant?: TViewVariant;
};

export function RelatedEntities({ emodel, variant = ViewVariant.Light }: Props) {
  const ionChannelModelIds = emodel.ion_channel_models.map((icm) => icm.id);

  return (
    <div className={cn({ 'mt-5': variant !== ViewVariant.Default })}>
      <Tabs defaultMessage="No related entities found" variant={variant}>
        <Tab label="ME-models">
          <RelatedListing
            id={`related-emodel-memodel-${emodel.id}`}
            dataType={ExtendedEntitiesTypeDict.Memodel}
            extraQueryParams={{ emodel__id: emodel.id }}
            variant={variant}
          />
        </Tab>
        <Tab label="Circuits">
          <RelatedListing
            id={`related-emodel-circuit-${emodel.id}`}
            dataType={ExtendedEntitiesTypeDict.Circuit}
            extraQueryParams={{
              generated_derivation__used_id: emodel.id,
              generated_derivation__derivation_type: DerivationTypeDictionary.EmodelCircuit,
            }}
            variant={variant}
          />
        </Tab>
        <Tab label="Ion channel models" visible={ionChannelModelIds.length > 0}>
          <RelatedListing
            id={`related-emodel-icm-${emodel.id}`}
            dataType={ExtendedEntitiesTypeDict.IonChannelModel}
            extraQueryParams={{ id__in: ionChannelModelIds }}
            variant={variant}
          />
        </Tab>
        <Tab label="Ephys traces used">
          <ExemplarTraces source={emodel} variant={variant} />
        </Tab>
      </Tabs>
    </div>
  );
}
