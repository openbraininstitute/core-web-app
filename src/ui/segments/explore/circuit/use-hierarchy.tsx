/* eslint-disable react/jsx-props-no-spreading */

'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { chunk, flatMap, isArray, keyBy, mergeWith, uniqBy } from 'es-toolkit/compat';
import pMap from 'p-map';

import {
  getCircuitHierarchyByDerivation,
  getCircuits,
} from '@/api/entitycore/queries/model/circuit';
import {
  CIRCUIT_HIERARCHY_DERIVATION_TYPES,
  CircuitDerivationColumnExpand,
} from '@/api/entitycore/types/entities/derivation';
import { DEFAULT_PAGE_SIZE } from '@/constants';
import { circuitScaleFilter } from '@/entity-configuration/domain/model/circuit';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import {
  CircuitRepresentationView,
  getAllCircuitIds,
  mergeHierarchyTrees,
  relatedCircuitsOf,
} from '@/ui/segments/explore/circuit/helpers';
import { keyBuilder } from '@/ui/use-query-keys/data';

import type { QueryClient } from '@tanstack/react-query';
import type { ICircuit } from '@/api/entitycore/types/entities/circuit';
import type { HierarchyTreeResponse } from '@/api/entitycore/types/shared/hierarchy';
import type { EntityCoreResponse, TFacets } from '@/api/entitycore/types/shared/response';
import type { WorkspaceContext } from '@/types/common';
import type {
  IDerivedFromGroup,
  IDerivedGroup,
  IMergedHierarchyNode,
  TCircuitRepresentationView,
} from '@/ui/segments/explore/circuit/helpers';

export async function fetchCircuitHierarchy(
  queryClient: QueryClient,
  { virtualLabId, projectId }: WorkspaceContext
): Promise<IMergedHierarchyNode[]> {
  const trees = await Promise.all(
    CIRCUIT_HIERARCHY_DERIVATION_TYPES.map((derivationType) =>
      queryClient.fetchQuery<HierarchyTreeResponse>({
        queryKey: keyBuilder.circuitsByDerivationTree({ virtualLabId, projectId, derivationType }),
        queryFn: () =>
          getCircuitHierarchyByDerivation({
            context: { virtualLabId, projectId },
            derivation_type: derivationType,
          }),
        staleTime: Number.POSITIVE_INFINITY,
      })
    )
  );
  return mergeHierarchyTrees(trees);
}

export function useFullRawHierarchy({
  view = CircuitRepresentationView.Flat,
}: {
  view: TCircuitRepresentationView | null;
}) {
  const queryClient = useQueryClient();
  const { virtualLabId, projectId } = useWorkspace();
  const { data: circuitHierarchy, isLoading: isLoadingFullHierarchy } = useQuery({
    queryKey: keyBuilder.fullCircuitHierarchy({ virtualLabId, projectId }),
    queryFn: async () => {
      const tree = await fetchCircuitHierarchy(queryClient, { virtualLabId, projectId });
      const IDs = getAllCircuitIds(tree);
      const chunks = chunk(IDs, 30);
      const result = await pMap(
        chunks,
        (chunkIDs) =>
          queryClient.ensureQueryData<EntityCoreResponse<ICircuit>>({
            queryKey: keyBuilder.manyCircuits({
              page: 1,
              page_size: DEFAULT_PAGE_SIZE,
              id__id: chunkIDs,
              withFacets: false,
              virtualLabId,
              projectId,
              // Keep the cache key in sync with the expanded fetch below.
              expand: CircuitDerivationColumnExpand,
              ...circuitScaleFilter,
            }),
            queryFn: () =>
              getCircuits({
                withFacets: false,
                context: virtualLabId && projectId ? { virtualLabId, projectId } : undefined,
                // Enrich hierarchy rows with their incoming derivations so the "Derivation type"
                // column renders in the tree view too, matching the flat list (issue #517).
                expand: CircuitDerivationColumnExpand,
                filters: {
                  page: 1,
                  page_size: DEFAULT_PAGE_SIZE,
                  id__in: chunkIDs,
                  ...circuitScaleFilter,
                },
              }),
          }),
        { concurrency: 5 }
      );
      const allCircuits = flatMap(result, (r) => r.data);
      const allFacets = mergeWith(
        {},
        ...result.map((r) => r.facets || {}),
        (objValue: TFacets[], srcValue: TFacets[]) => {
          if (isArray(objValue)) {
            return uniqBy([...objValue, ...srcValue], 'id');
          }
          return undefined; // default merge for non-arrays
        }
      );
      const totalPageSize = result.reduce((sum, r) => sum + r.pagination.page_size, 0);

      return {
        tree,
        data: allCircuits,
        facets: allFacets,
        pagination: {
          page: 1,
          page_size: DEFAULT_PAGE_SIZE,
          total_items: totalPageSize,
        },
      };
    },
    enabled: view === CircuitRepresentationView.Hierarchy,
    staleTime: Infinity,
    gcTime: 3_600_000, // 1 hour
  });

  return { circuitHierarchy, isLoadingFullHierarchy };
}

export function useHierarchyAllLevels({ entityId }: WorkspaceContext & { entityId: string }) {
  const { circuitHierarchy, isLoadingFullHierarchy } = useFullRawHierarchy({
    view: CircuitRepresentationView.Hierarchy,
  });

  if (!circuitHierarchy) {
    return {
      derived: [] as IDerivedGroup[],
      derivedFrom: undefined as IDerivedFromGroup | undefined,
      isLoading: isLoadingFullHierarchy,
    };
  }

  return {
    ...relatedCircuitsOf(circuitHierarchy.tree, keyBy(circuitHierarchy.data, 'id'), entityId),
    isLoading: false,
  };
}
