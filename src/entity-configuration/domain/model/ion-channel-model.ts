import {
  getIonChannelModel,
  getIonChannelModels,
} from '@/api/entitycore/queries/model/ion-channel-model';
import { EntityTypeDict } from '@/api/entitycore/types/entity-type';
import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { DetailViewSectionsDict } from '@/entity-configuration/definitions/types';
import { EntityTypeGroup } from '@/entity-configuration/domain/group';
import { EntitySlug } from '@/entity-configuration/domain/slug';

import type { IonChannelModel as IIonChannelModel } from '@/api/entitycore/types/entities/ion-channel';
import type { EntityCoreTypeConfig } from '@/entity-configuration/domain/types';

export const IonChannelModel: EntityCoreTypeConfig<IIonChannelModel> = {
  group: EntityTypeGroup.Models,
  title: 'Ion channel model',
  extendedType: ExtendedEntitiesTypeDict.IonChannelModel,
  isDeletable: true,
  type: EntityTypeDict.IonChannelModel,
  slug: EntitySlug.IonChannelModel,
  api: {
    config: {
      allowedFacets: true,
      ilikeSearchEnabled: true,
    },
    query: {
      list: (...params) => {
        return getIonChannelModels({
          ...params,
          context: params[0].context,
          withFacets: params[0].withFacets,
          filters: { ...params[0].filters },
        });
      },
      one: getIonChannelModel,
    },
  },
  asset: {
    extension: 'application/json',
  },
  detailViewSections: [
    DetailViewSectionsDict.Overview,
    DetailViewSectionsDict.Analysis,
    DetailViewSectionsDict.Configuration,
    DetailViewSectionsDict.RelatedPublications,
    DetailViewSectionsDict.RelatedArtifacts,
  ],
  isBookmarkable: false,
  isDownloadable: true,
  isCopyable: true,
  isSimulatable: true,
} as const;
