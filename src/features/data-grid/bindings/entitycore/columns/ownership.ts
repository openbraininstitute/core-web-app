import { match } from 'ts-pattern';

import { Align, FilterOptionsKind, FilterValueKind, OperatorId } from '@/features/data-grid/core';
import { IconBadgeTone } from '@/ui/molecules/icon-badge/helpers';

import type { TAnyEntityGridDefinition } from '@/features/data-grid/bindings/entitycore/registry';
import type {
  IColumnModel,
  IGridWorkspace,
  TFilterModel,
  TFilterOptionsSource,
  TFilterValue,
} from '@/features/data-grid/core';
import type { TIconName } from '@/ui/molecules/icon';
import type { TIconBadgeTone } from '@/ui/molecules/icon-badge/helpers';

export const PROJECT_OWNERSHIP_RENDERER = 'projectOwnership';
export const VISIBILITY_RENDERER = 'visibility';
export const VISIBILITY_HEADER_RENDERER = 'visibilityHeader';

export const OWNERSHIP_COLUMN_ID = 'projectOwnership';
export const VISIBILITY_COLUMN_ID = 'visibility';

type TBadgeSpec = { icon: TIconName; tone: TIconBadgeTone };
type TOwnershipParams = Record<string, unknown>;

/** Option ids are persisted in saved filters; labels may change, ids may not. */
export const ProjectOwnership = { Current: 'current', Other: 'other' } as const;
export type TProjectOwnership = (typeof ProjectOwnership)[keyof typeof ProjectOwnership];
export const ProjectOwnershipLabel = {
  [ProjectOwnership.Current]: 'This project',
  [ProjectOwnership.Other]: 'Other project',
} as const;
/** Tooltip of an Other project cell. The list shows only the public data of other projects. */
export const OTHER_PROJECT_HINT = 'Public data from another project';
/** Only the current project's rows carry a badge; the cells and the filter options share it. */
export const ProjectOwnershipBadge: Partial<Record<TProjectOwnership, TBadgeSpec>> = {
  [ProjectOwnership.Current]: { icon: 'people', tone: IconBadgeTone.Project },
};

export const Visibility = { Public: 'public', Private: 'private' } as const;
export type TVisibility = (typeof Visibility)[keyof typeof Visibility];
export const VisibilityLabel = {
  [Visibility.Public]: 'Public',
  [Visibility.Private]: 'Private',
} as const;
export const VisibilityBadge: Record<TVisibility, TBadgeSpec> = {
  [Visibility.Public]: { icon: 'globe', tone: IconBadgeTone.Public },
  [Visibility.Private]: { icon: 'people', tone: IconBadgeTone.Project },
};
export const VisibilityHint = {
  [Visibility.Public]: 'Anyone on the platform can view and use it (read-only).',
  [Visibility.Private]: 'Only project members can view, use, and edit it.',
} as const;
const VISIBILITIES: ReadonlyArray<TVisibility> = Object.values(Visibility);

/** The visibilities the filter `value` shows: every one when no filter is set. */
export function shownVisibilities(value: TFilterValue | undefined): TVisibility[] {
  if (value?.kind !== FilterValueKind.Set) return [...VISIBILITIES];
  return VISIBILITIES.filter((v) => value.values.includes(v));
}

/** Clicking `visibility`: with all shown, only it stays; a hidden one brings all back; null when it is the only one shown. */
export function toggledVisibility(
  shown: ReadonlyArray<TVisibility>,
  visibility: TVisibility
): TVisibility[] | null {
  if (shown.length === VISIBILITIES.length) return [visibility];
  return shown.includes(visibility)
    ? null
    : VISIBILITIES.filter((v) => v === visibility || shown.includes(v));
}

/** The Visibility filter entry that shows `shown`; null clears it when every one is shown. */
export function visibilityFilterEntry(columnId: string, shown: ReadonlyArray<TVisibility>) {
  return shown.length === VISIBILITIES.length
    ? null
    : {
        columnId,
        operator: OperatorId.In,
        value: { kind: FilterValueKind.Set, values: [...shown] },
      };
}

/** Order weights that put both columns ahead of every column declaring none. */
const VISIBILITY_COLUMN_ORDER = -10_000;
const OWNERSHIP_COLUMN_ORDER = -9_999;

/** The fields a row's ownership is read from. */
export interface IOwnershipRow {
  authorized_public?: boolean | null;
  authorized_project_id?: string | null;
}

export function ownershipOf(row: IOwnershipRow, projectId?: string): TProjectOwnership | null {
  if (!row.authorized_project_id || !projectId) return null;
  return row.authorized_project_id === projectId
    ? ProjectOwnership.Current
    : ProjectOwnership.Other;
}

export function visibilityOf(row: IOwnershipRow): TVisibility | null {
  if (typeof row.authorized_public !== 'boolean') return null;
  return row.authorized_public ? Visibility.Public : Visibility.Private;
}

/** Options that cover every row, each shown as its badge when it has one. */
function exhaustiveOptions<Id extends string>(
  labels: Record<Id, string>,
  badges: Partial<Record<Id, TBadgeSpec>>,
  hints: Partial<Record<Id, string>> = {}
): TFilterOptionsSource {
  return {
    kind: FilterOptionsKind.Static,
    items: (Object.keys(labels) as Id[]).map((id) => ({
      id,
      label: labels[id],
      ...(badges[id] && { badge: badges[id] }),
      ...(hints[id] && { hint: hints[id] }),
    })),
    searchable: false,
    exhaustive: true,
  };
}

/** The one ticked option; none or every option ticked filters nothing. */
function single(value: TFilterValue | undefined): string | undefined {
  return value?.kind === FilterValueKind.Set && value.values.length === 1
    ? value.values[0]
    : undefined;
}

/**
 * Entitycore's `AuthorizedFilterMixin` takes only scalar `authorized_project_id`,
 * `authorized_project_id__neq` and `authorized_public`, combined with AND, so each option
 * maps to one of them and the server does all the filtering.
 */
function ownershipParams(value: TFilterValue, { projectId }: IGridWorkspace): TOwnershipParams {
  if (!projectId) return {};
  return match(single(value))
    .with(ProjectOwnership.Current, () => ({ authorized_project_id: projectId }))
    .with(ProjectOwnership.Other, () => ({ authorized_project_id__neq: projectId }))
    .otherwise(() => ({}));
}

function visibilityParams(value: TFilterValue): TOwnershipParams {
  return match(single(value))
    .with(Visibility.Public, () => ({ authorized_public: true }))
    .with(Visibility.Private, () => ({ authorized_public: false }))
    .otherwise(() => ({}));
}

export function projectOwnershipColumn<Row>(): IColumnModel<Row> {
  return {
    id: OWNERSHIP_COLUMN_ID,
    header: 'Project',
    order: OWNERSHIP_COLUMN_ORDER,
    auxiliary: true,
    width: { width: 124, minWidth: 120 },
    sortable: false,
    ownHoverCard: true,
    cellRenderer: PROJECT_OWNERSHIP_RENDERER,
    filter: {
      operators: [OperatorId.In],
      field: 'authorized_project_id',
      description: [
        {
          term: ProjectOwnershipLabel[ProjectOwnership.Current],
          text: 'its data, private or public.',
        },
        {
          term: ProjectOwnershipLabel[ProjectOwnership.Other],
          text: 'only the public data of other projects.',
        },
      ],
      options: exhaustiveOptions(ProjectOwnershipLabel, ProjectOwnershipBadge),
      toParams: ownershipParams,
      keepsSelection: true,
    },
  };
}

export function visibilityColumn<Row>(): IColumnModel<Row> {
  return {
    id: VISIBILITY_COLUMN_ID,
    header: 'Visibility',
    order: VISIBILITY_COLUMN_ORDER,
    sortable: false,
    align: Align.Center,
    width: { width: 76, minWidth: 68 },
    ownHoverCard: true,
    cellRenderer: VISIBILITY_RENDERER,
    headerRenderer: VISIBILITY_HEADER_RENDERER,
    getValue: (row) => {
      const visibility = visibilityOf(row as IOwnershipRow);
      return visibility ? VisibilityLabel[visibility] : null;
    },
    filter: {
      operators: [OperatorId.In],
      field: 'authorized_public',
      options: exhaustiveOptions(VisibilityLabel, VisibilityBadge, VisibilityHint),
      toParams: visibilityParams,
      keepsSelection: true,
    },
  };
}

/** Whether the ownership filters show `row`. A selection can keep rows they hide. */
export function isRowInOwnershipFilters(
  row: IOwnershipRow,
  filters: TFilterModel,
  projectId?: string
): boolean {
  const owner = single(filters[OWNERSHIP_COLUMN_ID]?.value);
  const visibility = single(filters[VISIBILITY_COLUMN_ID]?.value);
  return (
    (!owner || owner === ownershipOf(row, projectId)) &&
    (!visibility || visibility === visibilityOf(row))
  );
}

const OWNERSHIP_COLUMN_IDS = new Set([OWNERSHIP_COLUMN_ID, VISIBILITY_COLUMN_ID]);
const WITH_OWNERSHIP = new WeakMap<TAnyEntityGridDefinition, TAnyEntityGridDefinition>();
const WITHOUT_OWNERSHIP = new WeakMap<TAnyEntityGridDefinition, TAnyEntityGridDefinition>();

const hasOwnershipColumns = (definition: TAnyEntityGridDefinition) =>
  definition.schema.columns.some((c) => OWNERSHIP_COLUMN_IDS.has(c.id));

/**
 * `definition` with its columns replaced, memoised per definition so every mount sees one
 * object (a new one would rebuild the grid's columns and renderer registry).
 */
function withColumns(
  cache: WeakMap<TAnyEntityGridDefinition, TAnyEntityGridDefinition>,
  definition: TAnyEntityGridDefinition,
  columns: (current: TAnyEntityGridDefinition['schema']['columns']) => typeof current
): TAnyEntityGridDefinition {
  let variant = cache.get(definition);
  if (!variant) {
    variant = {
      ...definition,
      schema: { ...definition.schema, columns: columns(definition.schema.columns) },
    };
    cache.set(definition, variant);
  }
  return variant;
}

/** The definition with the Visibility column first and the hidden Project column after it. */
export function withOwnershipColumns(
  definition: TAnyEntityGridDefinition
): TAnyEntityGridDefinition {
  if (hasOwnershipColumns(definition)) return definition;
  return withColumns(WITH_OWNERSHIP, definition, (columns) => [
    visibilityColumn(),
    projectOwnershipColumn(),
    ...columns,
  ]);
}

/** The definition less both ownership columns, for a listing of one scope. */
export function withoutOwnershipColumns(
  definition: TAnyEntityGridDefinition
): TAnyEntityGridDefinition {
  if (!hasOwnershipColumns(definition)) return definition;
  return withColumns(WITHOUT_OWNERSHIP, definition, (columns) =>
    columns.filter((c) => !OWNERSHIP_COLUMN_IDS.has(c.id))
  );
}
