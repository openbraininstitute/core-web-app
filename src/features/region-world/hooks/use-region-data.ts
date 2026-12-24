import { queryOptions, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';

import {
  dataBrowseListingUsesBrainRegionHierarchy,
  type TExtendedEntitiesTypeDict,
} from '@/api/entitycore/types/extended-entity-type';
import { BrainRegionDirection } from '@/api/entitycore/types/shared/request';
import { useTabs } from '@/components/detail-view-tabs';
import { DATA_SECTION_SCOPE } from '@/constants';
import { getEntityByExtendedType } from '@/entity-configuration/domain/helpers';
import { useFlags } from '@/features/feature-flags';
import { POINTED_FOR_MS, RECORDS_SHOWN } from '@/features/region-world/constants';
import { listDataGroups } from '@/features/region-world/helpers';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { buildEntityCountQuery, resolveEntityCount } from '@/ui/segments/explore/browse-link';
import {
  DataSectionDataTypeTabsConfig,
  type TExploreDataTypeTabs,
} from '@/ui/segments/explore/helpers';
import { keyBuilderRegionWorld } from '@/ui/use-query-keys/region-world';

import type { EntityCoreResponse } from '@/api/entitycore/types/shared/response';
import type { IRegionDataGroup, IRegionRecord } from '@/features/region-world/types';

function regionCountQuery({
  type,
  ...place
}: {
  virtualLabId: string;
  projectId: string;
  hierarchyId: string;
  brainRegionId: string;
  type: TExtendedEntitiesTypeDict;
}) {
  const { query, queryKey } = buildEntityCountQuery({
    ...place,
    scope: DATA_SECTION_SCOPE,
    extendedType: type,
    applyBrainRegionFilter: dataBrowseListingUsesBrainRegionHierarchy(type),
  });
  return queryOptions({
    queryKey,
    queryFn: async () =>
      (await resolveEntityCount({
        query,
        entity: getEntityByExtendedType({ type }),
        extendedType: type,
      })) ?? 0,
    staleTime: Infinity,
  });
}

const isAnyType = () => true;

function useDataGroups(isListed: (type: TExtendedEntitiesTypeDict) => boolean): IRegionDataGroup[] {
  const flags = useFlags();
  return useMemo(() => listDataGroups(flags, isListed), [flags, isListed]);
}

export function useRegionForecast({
  regionId,
  hierarchyId,
}: {
  regionId?: string;
  hierarchyId: string;
}) {
  const queryClient = useQueryClient();
  const { virtualLabId, projectId } = useWorkspace();
  const groups = useDataGroups(isAnyType);
  const { activeTab } = useTabs<TExploreDataTypeTabs>({
    tabsConfig: DataSectionDataTypeTabsConfig,
    tabKey: 'group',
    shallow: true,
  });

  useEffect(() => {
    if (!regionId || !hierarchyId) return;
    const timer = setTimeout(() => {
      for (const { type } of groups.find(({ key }) => key === activeTab)?.types ?? []) {
        void queryClient.prefetchQuery(
          regionCountQuery({ virtualLabId, projectId, hierarchyId, brainRegionId: regionId, type })
        );
      }
    }, POINTED_FOR_MS);
    return () => clearTimeout(timer);
  }, [regionId, hierarchyId, virtualLabId, projectId, groups, activeTab, queryClient]);
}

export function useRegionData({
  regionId,
  hierarchyId,
}: {
  regionId: string;
  hierarchyId: string;
}): IRegionDataGroup[] {
  const workspace = useWorkspace();
  const groups = useDataGroups(dataBrowseListingUsesBrainRegionHierarchy);
  const types = groups.flatMap((group) => group.types.map(({ type }) => type));

  const counts = useQueries({
    queries: types.map((type) =>
      regionCountQuery({ ...workspace, hierarchyId, brainRegionId: regionId, type })
    ),
  });

  return groups.map((group) => ({
    ...group,
    types: group.types.map((one) => {
      const { data, isError } = counts[types.indexOf(one.type)];
      return { ...one, count: data, isFailed: isError };
    }),
  }));
}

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
