/**
 * @file Loads the first rows of a list before you open it.
 *
 * We call it when the mouse rests on the link of that list. It knows the filters you left on the
 * list, so it loads the rows you will see.
 *
 * @example
 * const warmFirstRows = useWarmFirstRows();
 * const onIntent = () => warmFirstRows('cell_morphology', { mode: SpeciesSelectionMode.All });
 */

'use client';

import { useQueryClient } from '@tanstack/react-query';

import { createWorkspaceSessionPersistence } from '@/features/data-grid/react/persistence/storage-persistence';
import { useWorkspace } from '@/ui/hooks/use-workspace';

import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { IListingSelection } from '@/features/data-grid/bindings/entitycore/types';

const loadFirstRows = () =>
  import('@/features/data-grid/bindings/entitycore/first-rows').catch(() => null);

/** Asks for the rows a Data listing opens with, so that they are there when it is opened. */
export function useWarmFirstRows() {
  const queryClient = useQueryClient();
  const { virtualLabId, projectId } = useWorkspace();

  return async (dataType: TExtendedEntitiesTypeDict, selection: IListingSelection) => {
    const rows = await loadFirstRows();
    const query = rows?.firstRowsQuery({ dataType, virtualLabId, projectId }, selection, [
      createWorkspaceSessionPersistence(`${virtualLabId}/${projectId}`),
    ]);
    if (query) await queryClient.prefetchQuery(query);
  };
}
