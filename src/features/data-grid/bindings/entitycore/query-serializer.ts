import isEqual from 'es-toolkit/compat/isEqual';

import {
  activeFilterTarget,
  advancedFilterDefsByKey,
  FilterOptionsKind,
  FilterValueKind,
  filterTargetForEntry,
  isAdvancedFilterKey,
  isFreeEntryTarget,
  OperatorId,
  resolveFilterTargets,
  SortDirection,
} from '@/features/data-grid/core';

import type {
  IColumnFilter,
  IFilterEntry,
  IFilterTarget,
  IGridQuery,
  IGridSchema,
  IGridWorkspace,
  TFilterModel,
  TSortModel,
} from '@/features/data-grid/core';

export type TEntitycoreParams = Record<string, unknown>;

export interface ISerializeOptions {
  /** how the free-text search maps to the API (entitycore `ilike_search` vs `search`) */
  searchMode?: 'ilike' | 'plain';
  /** for columns whose filter needs it to build their params (`toParams`) */
  workspace?: IGridWorkspace;
}

/** "contains" ilike: escape `%`/`_`, then wrap the term in `%…%`. */
export function toContainsPattern(input: string): string {
  return `%${input.replace(/[%_]/g, (m) => `\\${m}`)}%`;
}

/**
 * Per-operator serialization strategies. The only place that knows entitycore's
 * `field__op` param convention; a new operator needs a strategy here.
 */
type Strategy = (field: string, entry: IFilterEntry) => TEntitycoreParams;

const STRATEGIES: Record<string, Strategy> = {
  [OperatorId.Ilike]: (field, e) =>
    e.value.kind === FilterValueKind.Text && e.value.text.trim()
      ? { [`${field}__ilike`]: toContainsPattern(e.value.text.trim()) }
      : {},
  [OperatorId.Contains]: (field, e) =>
    e.value.kind === FilterValueKind.Text && e.value.text.trim()
      ? { [`${field}__contains`]: e.value.text.trim() }
      : {},
  [OperatorId.Eq]: (field, e) =>
    e.value.kind === FilterValueKind.Text && e.value.text.trim()
      ? { [field]: e.value.text.trim() }
      : {},
  [OperatorId.In]: (field, e) =>
    e.value.kind === FilterValueKind.Set && e.value.values.length
      ? { [`${field}__in`]: e.value.values }
      : {},
  // A handful of backend relation filters spell this `field_in`, not `field__in`
  // (e.g. `post_region__name_in`).
  [OperatorId.InSingleUnderscore]: (field, e) =>
    e.value.kind === FilterValueKind.Set && e.value.values.length
      ? { [`${field}_in`]: e.value.values }
      : {},
  [OperatorId.NotIn]: (field, e) =>
    e.value.kind === FilterValueKind.Set && e.value.values.length
      ? { [`${field}__not_in`]: e.value.values }
      : {},
  [OperatorId.Gte]: (field, e) =>
    e.value.kind === FilterValueKind.Number && e.value.value != null
      ? { [`${field}__gte`]: e.value.value }
      : {},
  [OperatorId.Lte]: (field, e) =>
    e.value.kind === FilterValueKind.Number && e.value.value != null
      ? { [`${field}__lte`]: e.value.value }
      : {},
  /**
   * Exact numeric match as a degenerate range.
   */
  [OperatorId.NumberEq]: (field, e) =>
    e.value.kind === FilterValueKind.Number && e.value.value != null
      ? { [`${field}__gte`]: e.value.value, [`${field}__lte`]: e.value.value }
      : {},
  [OperatorId.Range]: (field, e) => {
    if (e.value.kind !== FilterValueKind.Range) return {};
    const out: TEntitycoreParams = {};
    if (e.value.min != null) out[`${field}__gte`] = e.value.min;
    if (e.value.max != null) out[`${field}__lte`] = e.value.max;
    return out;
  },
  [OperatorId.DateRange]: (field, e) => {
    if (e.value.kind !== FilterValueKind.DateRange) return {};
    const out: TEntitycoreParams = {};
    if (e.value.from) out[`${field}__gte`] = e.value.from;
    if (e.value.to) out[`${field}__lte`] = e.value.to;
    return out;
  },
  [OperatorId.Bool]: (field, e) =>
    e.value.kind === FilterValueKind.Boolean && e.value.value != null
      ? { [field]: e.value.value }
      : {},
};

interface ColumnLookup {
  /** backend field for a filter entry, resolved from its ACTIVE target */
  filterField(columnId: string, targetId?: string): string;
  /** a column's own value → params mapping, when it has one */
  filterParams(columnId: string): IColumnFilter['toParams'];
  sortFields(columnId: string): string[];
}

export function buildColumnLookup<Row>(schema: IGridSchema<Row>): ColumnLookup {
  const byId = new Map(schema.columns.map((c) => [c.id, c] as const));
  // Advanced filters share the `filters` record, keyed by `adv:<group>:<filter>`, and
  // resolve to a field the same way — one strategy table serves both.
  const advanced = advancedFilterDefsByKey(schema);
  return {
    filterParams(columnId) {
      return byId.get(columnId)?.filter?.toParams;
    },
    filterField(columnId, targetId) {
      if (isAdvancedFilterKey(columnId)) {
        // An orphaned key (schema changed after state was persisted) resolves to '' so
        // it is dropped, never emitted as a param literally named `adv:…`.
        return advanced.get(columnId)?.field ?? '';
      }
      const c = byId.get(columnId);
      if (!c) return columnId;
      const target = activeFilterTarget(resolveFilterTargets(c), targetId);
      return target?.field ?? c.field ?? columnId;
    },
    sortFields(columnId) {
      const c = byId.get(columnId);
      const sf = c?.sortField ?? c?.field ?? columnId;
      return Array.isArray(sf) ? sf : [sf];
    },
  };
}

function serializeEntry(
  entry: IFilterEntry,
  lookup: ColumnLookup,
  workspace: ISerializeOptions['workspace'] = {}
): TEntitycoreParams {
  const toParams = lookup.filterParams(entry.columnId);
  if (toParams) return toParams(entry.value, workspace);
  const strategy = STRATEGIES[entry.operator] as Strategy | undefined;
  // An unresolvable entry (pruned advanced filter): `__in` on an empty name would corrupt the request.
  const field = lookup.filterField(entry.columnId, entry.targetId);
  return strategy && field ? strategy(field, entry) : {};
}

function serializeFilters(
  filters: TFilterModel,
  lookup: ColumnLookup,
  workspace: ISerializeOptions['workspace'] = {}
): TEntitycoreParams {
  return Object.assign(
    {},
    ...Object.values(filters).map((entry) => serializeEntry(entry, lookup, workspace))
  );
}

/** Whether the user picked an entry's values from the grid's facets. */
function picksFromFacet(target: IFilterTarget | undefined, entry: IFilterEntry): boolean {
  const source = target?.options;
  const facetSourced =
    !!target && !isFreeEntryTarget(target) && (!source || source.kind === FilterOptionsKind.Facets);
  const picked =
    entry.value.kind === FilterValueKind.Set ||
    (entry.operator === OperatorId.Eq &&
      source?.kind === FilterOptionsKind.Facets &&
      source.pickExact === true);
  return facetSourced && picked;
}

/** `facet_exclude` for a facets request sending `params`: the facet picks the host didn't override. */
export function facetExcludeParams<Row>(
  query: IGridQuery,
  schema: IGridSchema<Row>,
  params: TEntitycoreParams,
  options: Pick<ISerializeOptions, 'workspace'> = {}
): TEntitycoreParams {
  const lookup = buildColumnLookup(schema);
  const keys = Object.values(query.filters)
    .filter((entry) => picksFromFacet(filterTargetForEntry(schema, entry), entry))
    .flatMap((entry) => Object.entries(serializeEntry(entry, lookup, options.workspace)))
    .filter(([key, value]) => !(key in (query.params ?? {})) && isEqual(params[key], value))
    .map(([key]) => key);
  return keys.length ? { facet_exclude: [...new Set(keys)] } : {};
}

function serializeSort(sort: TSortModel, lookup: ColumnLookup): string[] {
  return sort.flatMap((s) =>
    lookup.sortFields(s.columnId).map((f) => `${s.direction === SortDirection.Asc ? '+' : '-'}${f}`)
  );
}

/** Turn the abstract {@link IGridQuery} into entitycore query params. */
export function serializeQuery<Row>(
  query: IGridQuery,
  schema: IGridSchema<Row>,
  options: ISerializeOptions = {}
): TEntitycoreParams {
  const lookup = buildColumnLookup(schema);
  const orderBy = serializeSort(query.sort, lookup);

  const params: TEntitycoreParams = {
    page: query.page,
    page_size: query.pageSize,
    ...serializeFilters(query.filters, lookup, options.workspace),
    ...(query.params ?? {}),
  };

  if (orderBy.length > 0) params.order_by = orderBy;

  const term = query.freeTextSearch?.trim();
  if (term) {
    if ((options.searchMode ?? 'plain') === 'ilike') params.ilike_search = `*${term}*`;
    else params.search = term;
  }

  return params;
}
