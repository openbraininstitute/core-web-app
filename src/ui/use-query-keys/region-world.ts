import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { WorkspaceContext } from '@/types/common';

const prefix = 'region-world';

interface IRegionKey {
  workspace: WorkspaceContext;
  regionId: string;
  type: TExtendedEntitiesTypeDict;
}

export const keyBuilderRegionWorld = {
  ofType: (type: TExtendedEntitiesTypeDict) => [prefix, type] as const,
  records: ({ workspace, regionId, type }: IRegionKey) =>
    [prefix, type, 'records', { ...workspace, regionId }] as const,
  inputs: ({ workspace, regionId, type, filters }: IRegionKey & { filters?: object }) =>
    [prefix, type, 'inputs', { ...workspace, regionId, filters: filters ?? null }] as const,
};
