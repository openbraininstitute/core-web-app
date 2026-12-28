/**
 * @file Two small types that describe a list on the Data pages.
 *
 * `IDataListing` says what the list shows, and in which project. `IListingSelection` says which
 * species and brain region it is filtered on.
 *
 * @example
 * const listing: IDataListing = { dataType: 'cell_morphology', virtualLabId, projectId };
 * const selection: IListingSelection = { mode: SpeciesSelectionMode.All };
 */

import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { TSpeciesSelectionMode } from '@/features/brain-region-hierarchy/types';
import type { WorkspaceContext } from '@/types/common';

/** A listing of the Data pages: what it lists, and in which project. */
export interface IDataListing extends WorkspaceContext {
  dataType: TExtendedEntitiesTypeDict;
}

/** The species mode and the brain region a listing is narrowed to. */
export interface IListingSelection {
  mode: TSpeciesSelectionMode;
  brainRegionId?: string | null;
}
