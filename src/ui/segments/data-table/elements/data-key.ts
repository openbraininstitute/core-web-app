import { compact } from 'es-toolkit/compat';

import { WorkspaceSection } from '@/constants';

import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { TWorkspaceScope, TWorkspaceSection } from '@/constants';
import type { Nullable } from '@/utils/type';

/** What a data key is made of: the project, the page and what it lists. */
export type TDataKeyParts = {
  virtualLabId?: string;
  projectId?: string;
  section?: TWorkspaceSection;
  dataType?: TExtendedEntitiesTypeDict;
  scope?: TWorkspaceScope;
  id?: string;
  extra?: string | null;
};

/** The key a listing's data and state go under: the parts that are given, joined with `/`. */
export const makeDataKey = ({
  virtualLabId,
  projectId,
  section,
  dataType,
  scope,
  id,
  extra,
}: Partial<
  Nullable<
    Omit<Required<TDataKeyParts>, 'scope' | 'id' | 'extra'> & {
      scope?: TWorkspaceScope | null;
      id?: string | null;
      extra?: string | undefined | null;
    }
  >
>) => {
  const dataKey = compact([virtualLabId, projectId, section, dataType, scope, id, extra]).join('/');
  return { dataKey };
};

/**
 * Key a grid's browse state (filters, sort, search, page) is saved under. In Data it leaves
 * out the vlab and project, so a listing keeps its filters when the workspace changes;
 * elsewhere it is the full {@link makeDataKey}.
 */
export const makeListingStateKey = (parts: Parameters<typeof makeDataKey>[0]) =>
  makeDataKey(
    parts.section === WorkspaceSection.Data
      ? { ...parts, virtualLabId: null, projectId: null }
      : parts
  ).dataKey;
