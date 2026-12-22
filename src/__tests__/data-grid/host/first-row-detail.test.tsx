import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { WorkspaceSection } from '@/constants';
import { getEntityGridDefinition } from '@/features/data-grid/bindings/entitycore';
import { EntityDataGrid } from '@/features/data-grid/host/browse-entity-grid';
import { defaultFlags } from '@/features/feature-flags/config';
import { FlagsProvider } from '@/features/feature-flags/provider';
import { virtualLabClickEventListener } from '@/ui/segments/mini-detail-view/event';

import type { EntityCoreIdentifiableNamed } from '@/api/entitycore/types/shared/global';
import type { IGridDataSource, IGridPage } from '@/features/data-grid/core';

vi.mock('@/ui/hooks/use-workspace', () => ({
  useWorkspace: () => ({ virtualLabId: 'vl', projectId: 'pr' }),
}));
vi.mock('@/features/brain-region-hierarchy/hooks', () => ({
  useWorkspaceHierarchyRegistry: () => ({ selectedBrainRegion: undefined }),
}));
vi.mock('@/features/data-grid/renderers/aggrid', () => ({ AgGridRenderer: () => null }));
vi.mock('@/ui/segments/mini-detail-view', () => ({ MiniDetailView: () => null }));
vi.mock('@/ui/segments/explore/circuit/elements/download-panel', () => ({
  DownloadPanel: () => null,
}));
vi.mock('@/features/brain-region-hierarchy/components/region-banner', () => ({
  PortalRegionBanner: () => null,
}));

const row = (id: string) => ({ id, name: id }) as EntityCoreIdentifiableNamed;

/** Answers each `extraQueryParams.listing` with the rows listed under it. */
function sourceOf(pages: Record<string, string[]>): IGridDataSource<EntityCoreIdentifiableNamed> {
  return {
    fetch: async ({ params }): Promise<IGridPage<EntityCoreIdentifiableNamed>> => {
      const ids = pages[String(params?.listing)] ?? [];
      return { rows: ids.map(row), total: ids.length };
    },
  };
}

let opened: string[] = [];
let stopListening: () => void = () => {};

beforeEach(() => {
  opened = [];
  stopListening = virtualLabClickEventListener<EntityCoreIdentifiableNamed>((event) => {
    if (event.detail.display && event.detail.data) opened.push(event.detail.data.id);
  });
});
afterEach(() => stopListening());

function renderGrid(
  source: IGridDataSource<EntityCoreIdentifiableNamed>,
  openFirstRowDetail = true
) {
  const dataType = ExtendedEntitiesTypeDict.Memodel;
  const definition = getEntityGridDefinition(dataType);
  if (!definition) throw new Error('expected memodel grid definition');
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const grid = (page: string) => (
    <QueryClientProvider client={client}>
      <FlagsProvider flags={defaultFlags}>
        <EntityDataGrid
          definition={definition}
          requireMiniDetailView={false}
          requireBrainRegion={false}
          section={WorkspaceSection.SimulateWorkflow}
          dataType={dataType}
          dataSourceOverride={source}
          extraQueryParams={{ listing: page }}
          openFirstRowDetail={openFirstRowDetail}
        />
      </FlagsProvider>
    </QueryClientProvider>
  );
  const { rerender } = render(grid('one'));
  return { showPage: (page: string) => act(async () => rerender(grid(page))) };
}

describe('EntityDataGrid openFirstRowDetail', () => {
  it('opens the first row once, and not again when other rows load', async () => {
    const { showPage } = renderGrid(sourceOf({ one: ['a', 'b'], two: ['c', 'd'] }));
    await waitFor(() => expect(opened).toEqual(['a']));

    await showPage('two');
    await new Promise((resolve) => {
      setTimeout(resolve, 50);
    });

    expect(opened).toEqual(['a']);
  });

  it('does not open later rows when the first result was empty', async () => {
    const { showPage } = renderGrid(sourceOf({ one: [], two: ['c'] }));
    await new Promise((resolve) => {
      setTimeout(resolve, 50);
    });

    await showPage('two');
    await new Promise((resolve) => {
      setTimeout(resolve, 50);
    });

    expect(opened).toEqual([]);
  });

  it('opens nothing without the option', async () => {
    renderGrid(sourceOf({ one: ['a'] }), false);
    await new Promise((resolve) => {
      setTimeout(resolve, 50);
    });

    expect(opened).toEqual([]);
  });
});
