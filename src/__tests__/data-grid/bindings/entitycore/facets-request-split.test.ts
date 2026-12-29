import { captureException } from '@sentry/nextjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { ApiError } from '@/api/error';
import { createEntitycorePagedDataSource } from '@/features/data-grid/bindings/entitycore/data-source.paged';
import { cellMorphologySchema } from '@/features/data-grid/bindings/entitycore/schemas/cell-morphology';
import { FilterOptionsKind, FilterValueKind, OperatorId } from '@/features/data-grid/core';

import type { IEntitycorePagedDataSourceOptions } from '@/features/data-grid/bindings/entitycore/data-source.paged';
import type { IGridQuery } from '@/features/data-grid/core';

/**
 * Rows and facets ride separate requests: faceting the whole filtered set costs far
 * more than one page, so a combined request makes the table wait on it.
 */

vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn() }));

const WORKSPACE = { virtualLabId: 'vl', projectId: 'pr' };

function query(over: Partial<IGridQuery> = {}): IGridQuery {
  return { page: 1, pageSize: 30, sort: [], filters: {}, ...over };
}

type TListArgs = { filters: Record<string, unknown>; withFacets?: boolean };

function makeSource(
  over: Partial<
    Pick<IEntitycorePagedDataSourceOptions<never>, 'withFacets' | 'transformParams' | 'schema'>
  > = {}
) {
  const listQueryFn = vi.fn(async (_args: TListArgs) => ({
    data: [],
    facets: { species: [{ id: 's1', label: 'Mus musculus', count: 3 }] },
    pagination: { page: 1, page_size: 30, total_items: 0 },
  }));
  const source = createEntitycorePagedDataSource({
    dataType: ExtendedEntitiesTypeDict.CellMorphology,
    schema: cellMorphologySchema,
    context: WORKSPACE,
    listQueryFn: listQueryFn as never,
    ...over,
  });
  return { source, listQueryFn };
}

describe('entitycore paged source — rows and facets are separate requests', () => {
  it('never asks the row request to compute facets', async () => {
    const { source, listQueryFn } = makeSource();
    await source.fetch(query({ page: 3 }));

    expect(listQueryFn).toHaveBeenCalledTimes(1);
    const args = listQueryFn.mock.calls[0][0];
    expect(args.withFacets).toBe(false);
    expect(args.filters.page).toBe(3);
  });

  it('drops the facets the row response happens to carry, so the pane has one source', async () => {
    const { source } = makeSource();
    const page = await source.fetch(query());
    expect(page.facets).toBeUndefined();
  });

  it('asks the facets request for zero rows', async () => {
    const { source, listQueryFn } = makeSource();
    const facets = await source.fetchFacets?.(query({ page: 4 }));

    const args = listQueryFn.mock.calls[0][0];
    expect(args.withFacets).toBe(true);
    expect(args.filters.page_size).toBe(0);
    expect(args.filters.page).toBe(1);
    expect(facets).toEqual({ species: [{ id: 's1', label: 'Mus musculus', count: 3 }] });
  });

  it('faces the same filters as the rows, so counts describe what is listed', async () => {
    const filters = {
      species: {
        columnId: 'species',
        operator: OperatorId.In,
        value: { kind: FilterValueKind.Set, values: ['Mus musculus'] },
      },
    };
    const { source, listQueryFn } = makeSource();

    await source.fetch(query({ filters }));
    await source.fetchFacets?.(query({ filters }));

    const [rowArgs, facetArgs] = listQueryFn.mock.calls.map((c) => c[0].filters);
    expect(rowArgs.subject__species__name__in).toEqual(['Mus musculus']);
    expect(facetArgs.subject__species__name__in).toEqual(['Mus musculus']);
  });

  it('lets each facet leave out its own pick, on the facets request only', async () => {
    const filters = {
      species: {
        columnId: 'species',
        operator: OperatorId.In,
        value: { kind: FilterValueKind.Set, values: ['Mus musculus'] },
      },
    };
    const { source, listQueryFn } = makeSource();

    await source.fetch(query({ filters }));
    await source.fetchFacets?.(query({ filters }));

    const [rowArgs, facetArgs] = listQueryFn.mock.calls.map((c) => c[0].filters);
    expect(rowArgs).not.toHaveProperty('facet_exclude');
    expect(facetArgs.facet_exclude).toEqual(['subject__species__name__in']);
  });

  it('leaves out a pick the host rewrites, so its scope still narrows that facet', async () => {
    const filters = {
      species: {
        columnId: 'species',
        operator: OperatorId.In,
        value: { kind: FilterValueKind.Set, values: ['Mus musculus'] },
      },
    };
    const { source, listQueryFn } = makeSource({
      transformParams: (p) => ({ ...p, subject__species__name__in: ['Rattus norvegicus'] }),
    });

    await source.fetchFacets?.(query({ filters }));

    const [facetArgs] = listQueryFn.mock.calls.map((c) => c[0].filters);
    expect(facetArgs.subject__species__name__in).toEqual(['Rattus norvegicus']);
    expect(facetArgs).not.toHaveProperty('facet_exclude');
  });

  it('reads a facet pick that builds its params from the workspace as the request does', async () => {
    const schema = {
      ...cellMorphologySchema,
      columns: [
        ...cellMorphologySchema.columns,
        {
          id: 'scoped',
          header: 'Scoped',
          filter: {
            operators: [OperatorId.In],
            field: 'scoped__name',
            options: { kind: FilterOptionsKind.Facets },
            toParams: (value: { kind: string; values?: string[] }, ws: { projectId?: string }) => ({
              scoped__name__in: [...(value.values ?? []), ws.projectId],
            }),
          },
        },
      ],
    } as typeof cellMorphologySchema;
    const filters = {
      scoped: {
        columnId: 'scoped',
        operator: OperatorId.In,
        value: { kind: FilterValueKind.Set, values: ['a'] },
      },
    };
    const { source, listQueryFn } = makeSource({ schema });

    await source.fetchFacets?.(query({ filters }));

    const [facetArgs] = listQueryFn.mock.calls.map((c) => c[0].filters);
    expect(facetArgs.scoped__name__in).toEqual(['a', 'pr']);
    expect(facetArgs.facet_exclude).toEqual(['scoped__name__in']);
  });

  it('offers no facets fetch at all when the host supplies its own', async () => {
    const { source } = makeSource({ withFacets: false });
    expect(source.fetchFacets).toBeUndefined();
  });
});

describe('entitycore paged source — a refused facet_exclude', () => {
  const SPECIES_PICK = {
    species: {
      columnId: 'species',
      operator: OperatorId.In,
      value: { kind: FilterValueKind.Set, values: ['Mus musculus'] },
    },
  };

  beforeEach(() => vi.mocked(captureException).mockClear());

  it('reports a 422 to Sentry and still fails, so the pickers say they could not load', async () => {
    const { source, listQueryFn } = makeSource();
    const refused = new ApiError('refused', {
      status: 422,
      details: { invalid_values: ['subject__species__name__in'] },
    });
    listQueryFn.mockRejectedValueOnce(refused);

    await expect(source.fetchFacets?.(query({ filters: SPECIES_PICK }))).rejects.toBe(refused);
    expect(listQueryFn).toHaveBeenCalledTimes(1);
    expect(captureException).toHaveBeenCalledWith(
      refused,
      expect.objectContaining({
        extra: expect.objectContaining({ facetExclude: ['subject__species__name__in'] }),
      })
    );
  });

  it('does not report a failure that is not a 422', async () => {
    const { source, listQueryFn } = makeSource();
    listQueryFn.mockRejectedValueOnce(new ApiError('down', { status: 500 }));

    await expect(source.fetchFacets?.(query({ filters: SPECIES_PICK }))).rejects.toThrow('down');
    expect(captureException).not.toHaveBeenCalled();
  });

  it('does not report a 422 on a request without facet_exclude', async () => {
    const { source, listQueryFn } = makeSource();
    listQueryFn.mockRejectedValueOnce(new ApiError('refused', { status: 422 }));

    await expect(source.fetchFacets?.(query())).rejects.toThrow('refused');
    expect(captureException).not.toHaveBeenCalled();
  });
});
