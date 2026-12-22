import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { type TViewVariant, ViewVariant } from '@/constants';
import { RelatedListing } from '@/ui/segments/detail-view/related-artifacts/related-listing';

import type { IonChannelModel } from '@/api/entitycore/types/entities/ion-channel';

export function EmodelRelatedArtifacts({
  icm,
  variant = ViewVariant.Light,
}: {
  icm: IonChannelModel;
  variant?: TViewVariant;
}) {
  return (
    <RelatedListing
      id={`related-icm-emodel-${icm.id}`}
      dataType={ExtendedEntitiesTypeDict.Emodel}
      extraQueryParams={{ ion_channel_model__id: icm.id }}
      variant={variant}
    />
  );
}
