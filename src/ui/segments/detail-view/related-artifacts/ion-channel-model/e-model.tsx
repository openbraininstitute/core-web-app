import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { type TViewVariant, ViewVariant, WorkspaceScope } from '@/constants';
import { BrowseEntityScope } from '@/features/views/listing/browse-entity';
import { useListingAreaClass } from '@/ui/segments/detail-view/related-artifacts/use-listing-area-class';
import { detailViewGridContainerClass } from '@/ui/segments/detail-view/variant-styles';
import { cn } from '@/utils/css-class';

import type { IonChannelModel } from '@/api/entitycore/types/entities/ion-channel';

export function EmodelRelatedArtifacts({
  icm,
  variant = ViewVariant.Light,
}: {
  icm: IonChannelModel;
  variant?: TViewVariant;
}) {
  const listingAreaClass = useListingAreaClass();

  return (
    <div className={listingAreaClass}>
      <BrowseEntityScope
        id={`related-icm-emodel-${icm.id}`}
        requireMiniDetailView
        allowFilter={false}
        allowSearch={false}
        dataType={ExtendedEntitiesTypeDict.Emodel}
        extraQueryParams={{ ion_channel_model__id: icm.id }}
        scope={WorkspaceScope.Combined}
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
