'use client';

import { createContext, use } from 'react';

import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { TWorkspaceScope } from '@/constants';
import type { IListingVariant } from '@/features/views/listing/variants/types';
import type { TExploreDataTypeTabs } from '@/ui/segments/explore/helpers';

/** The Data nav's state when a host (a picker in a modal) holds it instead of the URL: a row click tells the host and does not navigate. */
export interface IDataNav {
  scope: TWorkspaceScope;
  group: TExploreDataTypeTabs;
  dataType: TExtendedEntitiesTypeDict;
  variantSlug?: string;
  /** the host grid's `id`, so a row's count reads that grid's filtered total */
  instanceId?: string;
  onGroupChange: (group: TExploreDataTypeTabs) => void;
  onListingChange: (dataType: TExtendedEntitiesTypeDict, variant?: IListingVariant) => void;
}

export const DataNavContext = createContext<IDataNav | null>(null);

/** The host's nav state, or null on a Data route, where the URL drives the nav. */
export const useDataNav = () => use(DataNavContext);
