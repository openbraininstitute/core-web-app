import {
  dataBrowseListingUsesBrainRegionHierarchy,
  ExtendedEntitiesTypeDict,
  type TExtendedEntitiesTypeDict,
} from '@/api/entitycore/types/extended-entity-type';
import { START_ACTIVITIES } from '@/features/region-world/constants';
import {
  BrowseExperimentalDataExtendedTypes,
  DataSectionDataTypeTabsConfig,
  ExploreDataTypeTabs,
  isShownInData,
  ModelDataExtendedTypes,
  SimulationDataExtendedTypes,
} from '@/ui/segments/explore/helpers';
import {
  listWorkflows,
  WorkflowListContextDict,
  WorkflowListSortDict,
} from '@/ui/segments/workflows/config';

import type { FeatureFlags } from '@/features/feature-flags';
import type {
  IRegionDataGroup,
  IRegionDataType,
  IRegionStart,
} from '@/features/region-world/types';

const GROUP_TYPES = {
  [ExploreDataTypeTabs.Experimental]: BrowseExperimentalDataExtendedTypes,
  [ExploreDataTypeTabs.Models]: ModelDataExtendedTypes,
  [ExploreDataTypeTabs.Simulations]: SimulationDataExtendedTypes,
};

export function listDataGroups(
  flags: FeatureFlags,
  isListed: (type: TExtendedEntitiesTypeDict) => boolean
): IRegionDataGroup[] {
  return DataSectionDataTypeTabsConfig.map(({ key, title }) => ({
    key,
    title,
    types: Object.values(GROUP_TYPES[key])
      .filter((entity) => isShownInData(entity, flags) && isListed(entity.extendedType))
      .map(({ extendedType, title: name }) => ({ type: extendedType, title: name })),
  })).filter(({ types }) => types.length > 0);
}

export function listStarts(flags: FeatureFlags): IRegionStart[] {
  return START_ACTIVITIES.flatMap((activity) =>
    listWorkflows({
      activity,
      flags,
      context: WorkflowListContextDict.Configure,
      sort: WorkflowListSortDict.Order,
    })
      .filter(({ disabled, legacy }) => !disabled && !legacy)
      .flatMap((workflow) => {
        const inputs = workflow.configurationInputs ?? [];
        return inputs.length > 0
          ? [{ activity, workflow, inputs: inputs.map(({ type, filters }) => ({ type, filters })) }]
          : [];
      })
  );
}

export const belongsToRegion = (type: TExtendedEntitiesTypeDict) =>
  type !== ExtendedEntitiesTypeDict.SimulatableExtracellularRecordingArray &&
  dataBrowseListingUsesBrainRegionHierarchy(type);

const countOf = ({ count }: IRegionDataType) => count ?? 0;

export const totalOf = (types: IRegionDataType[]) =>
  types.reduce((total, type) => total + countOf(type), 0);

export const isCounted = ({ count }: IRegionDataType) => count !== undefined;

export const hasNoData = (groups: IRegionDataGroup[]) =>
  groups.every(({ types }) => types.every(({ count }) => count === 0));

export function splitByContent(types: IRegionDataType[]): {
  filled: IRegionDataType[];
  empty: IRegionDataType[];
} {
  const empty = types.filter(({ count }) => count === 0);
  const filled = types.filter(({ count }) => count !== 0);
  return {
    filled: types.every(isCounted) ? filled.sort((a, b) => countOf(b) - countOf(a)) : filled,
    empty,
  };
}
