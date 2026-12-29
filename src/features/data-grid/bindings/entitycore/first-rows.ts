/**
 * @file Builds the request for the first rows of a list, before the list is on screen.
 *
 * The server uses it when a page opens, and a link uses it when the mouse is on it. It builds the
 * same request that the table makes later. So the table finds its rows already loaded, and does not
 * ask again.
 *
 * @example
 * const query = firstRowsQuery(
 *   { dataType: 'cell_morphology', virtualLabId, projectId },
 *   { mode: SpeciesSelectionMode.All }
 * );
 * if (query) await queryClient.prefetchQuery(query);
 */

import { dataBrowseListingUsesBrainRegionHierarchy } from '@/api/entitycore/types/extended-entity-type';
import { DATA_LISTING_PROPS, DEFAULT_PAGE_SIZE } from '@/constants';
import { SpeciesSelectionMode } from '@/features/brain-region-hierarchy/types';
import { createEntitycorePagedDataSource } from '@/features/data-grid/bindings/entitycore/data-source.paged';
import { getEntityGridDefinition } from '@/features/data-grid/bindings/entitycore/registry';
import { GridController } from '@/features/data-grid/core';
import { brainRegionParams } from '@/features/data-grid/host/listing-params';
import { gridQueryKey } from '@/features/data-grid/listing-queries';
import { makeDataKey, makeListingStateKey } from '@/ui/segments/data-table/elements/data-key';

import type {
  IDataListing,
  IListingSelection,
} from '@/features/data-grid/bindings/entitycore/types';
import type { IStatePersistence } from '@/features/data-grid/core';

const { section, scope } = DATA_LISTING_PROPS;

/** The start of the query keys of a Data listing. */
export function dataListingKey({ dataType, virtualLabId, projectId }: IDataListing) {
  const { dataKey } = makeDataKey({ virtualLabId, projectId, section, dataType, scope });
  return gridQueryKey(dataType, dataKey);
}

/**
 * The query of the rows a Data listing shows first, the same one its grid asks with.
 *
 * @param persistence where the browser keeps the listing's saved filters, sort, search and page
 * @returns null when the listing draws its own body, or needs a brain region and none is selected
 */
export function firstRowsQuery(
  listing: IDataListing,
  { mode, brainRegionId }: IListingSelection,
  persistence?: IStatePersistence[]
) {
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
  const controller = new GridController({
    schema,
    context: { dataType, section, scope },
    instanceKey: makeListingStateKey({ virtualLabId, projectId, section, dataType, scope }),
    persistence,
    defaultPageSize: DEFAULT_PAGE_SIZE,
  });
  const query = controller.buildQuery(brainRegionParams(needsRegion ? brainRegionId : null));
  return {
    queryKey: [...dataListingKey(listing), query],
    queryFn: () => source.fetch(query),
  };
}
