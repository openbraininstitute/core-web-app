import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { EntityCoreResource } from '@/api/entitycore/types/shared/global';
import type { IEntity } from '@/features/logbook/types';
import type { TExploreDataTypeTabs } from '@/ui/segments/explore/helpers';
import type { ResolvedWorkflow, TActivityValue } from '@/ui/segments/workflows/config';

export type TRegionRecord = EntityCoreResource & IEntity;

export interface IRegionDataType {
  type: TExtendedEntitiesTypeDict;
  title: string;
  count?: number | null;
}

export interface IRegionDataGroup {
  key: TExploreDataTypeTabs;
  title: string;
  types: IRegionDataType[];
}

export interface IRegionInput {
  type: TExtendedEntitiesTypeDict;
  filters?: Record<string, unknown>;
}

export interface IRegionStart {
  activity: TActivityValue;
  workflow: ResolvedWorkflow;
  inputs: IRegionInput[];
}
