import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { WorkspaceContext } from '@/types/common';

const prefix = 'region-world';

interface IRegionKey {
  workspace: WorkspaceContext;
  regionId: string;
  type: TExtendedEntitiesTypeDict;
}

export const keyBuilderRegionWorld = {
  records: ({ workspace, regionId, type }: IRegionKey) =>
    [`${prefix}/records`, { ...workspace, regionId, type }] as const,
  inputs: ({ workspace, regionId, type, filters }: IRegionKey & { filters?: object }) =>
    [`${prefix}/inputs`, { ...workspace, regionId, type, filters: filters ?? null }] as const,
};
