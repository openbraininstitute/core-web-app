import { dataBrowseListingUsesBrainRegionHierarchy } from '@/api/entitycore/types/extended-entity-type';
import { DATA_LISTING_PROPS, DEFAULT_PAGE_SIZE } from '@/constants';
import { SpeciesSelectionMode } from '@/features/brain-region-hierarchy/types';
import { createEntitycorePagedDataSource } from '@/features/data-grid/bindings/entitycore/data-source.paged';
import { getEntityGridDefinition } from '@/features/data-grid/bindings/entitycore/registry';
import { buildGridQuery, createInitialState } from '@/features/data-grid/core';
import { brainRegionParams } from '@/features/data-grid/host/listing-params';
import { gridQueryKey } from '@/features/data-grid/listing-queries';
import { makeDataKey } from '@/ui/segments/data-table/elements/data-key';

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

const { section, scope } = DATA_LISTING_PROPS;

/** The start of the query keys of a Data listing. */
export function dataListingKey({ dataType, virtualLabId, projectId }: IDataListing) {
  const { dataKey } = makeDataKey({ virtualLabId, projectId, section, dataType, scope });
  return gridQueryKey(dataType, dataKey);
}

/**
 * The query of the rows a Data listing shows first, the same one its grid asks with.
 *
 * @returns null when the listing draws its own body, or needs a brain region and none is selected
 */
export function firstRowsQuery(listing: IDataListing, { mode, brainRegionId }: IListingSelection) {
  const { dataType, virtualLabId, projectId } = listing;
  const definition = getEntityGridDefinition(dataType);
  const needsRegion =
    mode === SpeciesSelectionMode.Focused && dataBrowseListingUsesBrainRegionHierarchy(dataType);
  if (!definition || definition.plugin || (needsRegion && !brainRegionId)) return null;

  const { schema } = definition;
  const source = createEntitycorePagedDataSource({
    dataType,
    schema,
    context: { virtualLabId, projectId },
  });
  const query = buildGridQuery(
    createInitialState(schema, { dataType, section, scope }, DEFAULT_PAGE_SIZE),
    brainRegionParams(needsRegion ? brainRegionId : null)
  );
  return {
    queryKey: [...dataListingKey(listing), query],
    queryFn: () => source.fetch(query),
  };
}
