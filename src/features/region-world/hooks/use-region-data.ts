import { useQueries, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import {
  dataBrowseListingUsesBrainRegionHierarchy,
  type TExtendedEntitiesTypeDict,
} from '@/api/entitycore/types/extended-entity-type';
import { BrainRegionDirection } from '@/api/entitycore/types/shared/request';
import { DATA_SECTION_SCOPE } from '@/constants';
import { getEntityByExtendedType } from '@/entity-configuration/domain/helpers';
import { useFlags } from '@/features/feature-flags';
import { RECORDS_SHOWN } from '@/features/region-world/constants';
import { listDataGroups } from '@/features/region-world/helpers';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { buildEntityCountQuery, resolveEntityCount } from '@/ui/segments/explore/browse-link';
import { keyBuilderRegionWorld } from '@/ui/use-query-keys/region-world';

import type { EntityCoreResponse } from '@/api/entitycore/types/shared/response';
import type { IRegionDataGroup, IRegionRecord } from '@/features/region-world/types';

/** Every data type of a region with its number of records; shares its counts with the data menu. */
export function useRegionData({
  regionId,
  hierarchyId,
}: {
  regionId: string;
  hierarchyId: string;
}): IRegionDataGroup[] {
  const workspace = useWorkspace();
  const flags = useFlags();
  const groups = useMemo(
    () => listDataGroups(flags, dataBrowseListingUsesBrainRegionHierarchy),
    [flags]
  );
  const types = groups.flatMap((group) => group.types.map(({ type }) => type));

  const counts = useQueries({
    queries: types.map((type) => {
      const { query, queryKey } = buildEntityCountQuery({
        ...workspace,
        hierarchyId,
        brainRegionId: regionId,
        scope: DATA_SECTION_SCOPE,
        extendedType: type,
        applyBrainRegionFilter: true,
      });
      return {
        queryKey,
        queryFn: async () =>
          (await resolveEntityCount({
            query,
            entity: getEntityByExtendedType({ type }),
            extendedType: type,
          })) ?? 0,
        staleTime: Infinity,
      };
    }),
  });

  return groups.map((group) => ({
    ...group,
    types: group.types.map((one) => {
      const { data, isError } = counts[types.indexOf(one.type)];
      return { ...one, count: data, isFailed: isError };
    }),
  }));
}

/** The newest records of one data type in a region. */
export function useRegionRecords({
  regionId,
  type,
}: {
  regionId: string;
  type?: TExtendedEntitiesTypeDict;
}) {
  const workspace = useWorkspace();
  return useQuery({
    queryKey: keyBuilderRegionWorld.records({
      workspace,
      regionId,
      type: type as TExtendedEntitiesTypeDict,
    }),
    queryFn: async (): Promise<IRegionRecord[]> => {
      const response = await getEntityByExtendedType({ type })?.api.query.list?.({
        withFacets: false,
        context: workspace,
        filters: {
          page: 1,
          page_size: RECORDS_SHOWN,
          order_by: '-creation_date',
          within_brain_region_brain_region_id: regionId,
          within_brain_region_direction: BrainRegionDirection.ASCENDANTS_AND_DESCENDANTS,
        },
      });
      return (response as EntityCoreResponse<IRegionRecord> | undefined)?.data ?? [];
    },
    enabled: !!type,
    staleTime: 60_000,
  });
}
