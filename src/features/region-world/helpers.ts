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

import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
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

/** The data types that belong to a brain region, in the order the data menu lists them. */
export function listDataGroups(
  flags: FeatureFlags,
  belongsToRegion: (type: TExtendedEntitiesTypeDict) => boolean
): IRegionDataGroup[] {
  return DataSectionDataTypeTabsConfig.map(({ key, title }) => ({
    key,
    title,
    types: Object.values(GROUP_TYPES[key])
      .filter((entity) => isShownInData(entity, flags) && belongsToRegion(entity.extendedType))
      .map(({ extendedType, title: name }) => ({
        type: extendedType,
        title: name,
        isFailed: false,
      })),
  })).filter(({ types }) => types.length > 0);
}

/** The workflows that take their input from a brain region's data. */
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

const countOf = ({ count = 0 }: IRegionDataType) => count;

export const totalOf = (types: IRegionDataType[]) =>
  types.reduce((total, type) => total + countOf(type), 0);

export const isCounted = ({ count, isFailed }: IRegionDataType) => isFailed || count !== undefined;

/** Splits types into those with records, the fullest first, and those known to be empty. */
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
