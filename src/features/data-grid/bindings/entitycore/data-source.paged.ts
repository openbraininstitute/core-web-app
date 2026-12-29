import { captureException } from '@sentry/nextjs';

import { ApiError } from '@/api/error';
import { FACETS_ONLY_PAGE } from '@/constants';
import { getEntityByExtendedType } from '@/entity-configuration/domain/helpers';
import {
  facetExcludeParams,
  serializeQuery,
} from '@/features/data-grid/bindings/entitycore/query-serializer';

import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { EntityCoreResponse } from '@/api/entitycore/types/shared/response';
import type {
  ISerializeOptions,
  TEntitycoreParams,
} from '@/features/data-grid/bindings/entitycore/query-serializer';
import type {
  IGridDataSource,
  IGridPage,
  IGridQuery,
  IGridSchema,
  IGridWorkspace,
  TFacets,
} from '@/features/data-grid/core';
import type { WorkspaceContext } from '@/types/common';

export type TListQueryFn<Row> = (args: {
  filters: Record<string, unknown>;
  withFacets?: boolean;
  context: WorkspaceContext;
}) => Promise<EntityCoreResponse<Row> | undefined>;

export interface IEntitycorePagedDataSourceOptions<Row> {
  /** routes to the entity's domain config (single source of truth); omit with a `listQueryFn` for an endpoint that has none */
  dataType?: TExtendedEntitiesTypeDict;
  /** schema, used to resolve column ids → backend fields for sort/filter */
  schema: IGridSchema<Row>;
  context: WorkspaceContext;
  /** overrides the entity's domain `query.list`; must be server-side paginated */
  listQueryFn?: TListQueryFn<Row>;
  withFacets?: boolean;
  /** post-processes the serialized params (applied last) */
  transformParams?: (params: TEntitycoreParams) => TEntitycoreParams;
  /** overrides the search mode read from the entity's `ilikeSearchEnabled` */
  searchMode?: ISerializeOptions['searchMode'];
}

function entitySearchMode(dataType?: TExtendedEntitiesTypeDict): ISerializeOptions['searchMode'] {
  const entity = dataType ? getEntityByExtendedType({ type: dataType }) : undefined;
  return entity?.api?.config?.ilikeSearchEnabled ? 'ilike' : 'plain';
}

/**
 * The entitycore params this source sends for `query`, before the host's `transformParams`.
 * Shared with the Data/Notebooks sidebar counts so both build the same request.
 */
export function serializeEntitycoreQuery<Row>(
  dataType: TExtendedEntitiesTypeDict,
  schema: IGridSchema<Row>,
  query: IGridQuery,
  workspace?: IGridWorkspace
): TEntitycoreParams {
  return serializeQuery(query, schema, { searchMode: entitySearchMode(dataType), workspace });
}

function reportRefusedFacetExclude(
  error: unknown,
  exclude: TEntitycoreParams,
  dataType: TExtendedEntitiesTypeDict | undefined
): void {
  const refused = error instanceof ApiError && error.cause?.status === 422;
  if (!refused || !('facet_exclude' in exclude)) return;
  captureException(error, {
    tags: { section: 'data-grid', type: 'facet-exclude-refused', dataType },
    extra: { facetExclude: exclude.facet_exclude, details: error.cause?.details },
  });
}

/**
 * The default {@link IGridDataSource}: one server page per request, delegating to the
 * entity's domain config (`api.query.list`), which owns endpoint, `narrowFilters`,
 * `ilikeSearchEnabled` and facets. The grid contributes only page/sort/filter/search.
 */
export function createEntitycorePagedDataSource<Row>(
  options: IEntitycorePagedDataSourceOptions<Row>
): IGridDataSource<Row> {
  const { dataType, schema, context, listQueryFn, withFacets = true, transformParams } = options;
  const entity = dataType ? getEntityByExtendedType({ type: dataType }) : undefined;
  const searchMode = options.searchMode ?? entitySearchMode(dataType);

  const paramsFor = (query: IGridQuery): TEntitycoreParams => {
    const serialized = serializeQuery(query, schema, { searchMode, workspace: context });
    return transformParams ? transformParams(serialized) : serialized;
  };
  const run = (args: Parameters<TListQueryFn<Row>>[0]) =>
    (listQueryFn ? listQueryFn(args) : entity?.api?.query?.list?.(args)) as Promise<
      EntityCoreResponse<Row> | undefined
    >;

  const fetch = async (query: IGridQuery): Promise<IGridPage<Row>> => {
    // Never `with_facets` here: faceting the whole filtered set costs far more than
    // the page itself, and the rows would wait on it. See `fetchFacets`.
    const res = await run({ filters: paramsFor(query), withFacets: false, context });

    return {
      rows: res?.data ?? [],
      total: res?.pagination?.total_items ?? 0,
    };
  };

  // Left undefined when the host fetches facets itself, so the grid does not run a
  // second, losing request alongside the host's own.
  if (!withFacets) return { fetch };

  const fetchFacets = async (query: IGridQuery): Promise<TFacets | undefined> => {
    // Same filters as the rows, but each facet leaves out its own pick; no rows, only buckets.
    const params = paramsFor(query);
    const exclude = facetExcludeParams(query, schema, params, { workspace: context });
    const res = await run({
      filters: { ...params, ...exclude, ...FACETS_ONLY_PAGE },
      withFacets: true,
      context,
    }).catch((error: unknown) => {
      reportRefusedFacetExclude(error, exclude, dataType);
      throw error;
    });
    return res?.facets as TFacets | undefined;
  };

  return { fetch, fetchFacets };
}
