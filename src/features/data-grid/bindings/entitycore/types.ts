import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { TSpeciesSelectionMode } from '@/features/brain-region-hierarchy/types';
import type { WorkspaceContext } from '@/types/common';

export interface IDataListing extends WorkspaceContext {
  dataType: TExtendedEntitiesTypeDict;
}

export interface IListingSelection {
  mode: TSpeciesSelectionMode;
  brainRegionId?: string | null;
}
