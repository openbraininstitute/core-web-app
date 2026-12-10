import { getCircuit, getCircuits } from '@/api/entitycore/queries/model/circuit';
import { CircuitScaleDictionary, type ICircuit } from '@/api/entitycore/types/entities/circuit';
import { EntityTypeDict } from '@/api/entitycore/types/entity-type';
import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { DetailViewSectionsDict } from '@/entity-configuration/definitions/types';
import { EntityTypeGroup } from '@/entity-configuration/domain/group';
import { EntitySlug } from '@/entity-configuration/domain/slug';
import { circuitElectrodesViewerPolicy } from '@/entity-configuration/domain/viewer-config';

import type { EntityCoreTypeConfig } from '@/entity-configuration/domain/types';

export const circuitScaleFilter = {
  scale__in: [CircuitScaleDictionary.WholeBrain],
};

export const WholeBrain: EntityCoreTypeConfig<ICircuit> = {
  group: EntityTypeGroup.Models,
  title: 'Whole brain',
  extendedType: ExtendedEntitiesTypeDict.WholeBrain,
  isDeletable: true,
  type: EntityTypeDict.Circuit,
  slug: EntitySlug.WholeBrain,
  api: {
    config: {
      allowedFacets: true,
      ilikeSearchEnabled: true,
      extraQueryKeyBuilder: circuitScaleFilter,
    },
    query: {
      list: (...params) => {
        return getCircuits({
          ...params,
          context: params[0].context,
          withFacets: params[0].withFacets,
          filters: {
            ...circuitScaleFilter,
            ...params[0].filters,
          },
        });
      },
      one: getCircuit,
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
  viewer: (ctx) => ({
    electrodes: circuitElectrodesViewerPolicy(ctx),
  }),
  isBookmarkable: false,
  isDownloadable: true,
  isCopyable: true,
  isSimulatable: true,
} as const;
