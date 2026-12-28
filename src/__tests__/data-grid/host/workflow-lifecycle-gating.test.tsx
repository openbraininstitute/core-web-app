import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { EntityLifecycleStatus } from '@/api/entitycore/types/shared/global';
import { WorkspaceSection } from '@/constants';
import { getEntityGridDefinition } from '@/features/data-grid/bindings/entitycore';
import { EntityDataGrid } from '@/features/data-grid/host/browse-entity-grid';
import { defaultFlags } from '@/features/feature-flags/config';
import { FlagsProvider } from '@/features/feature-flags/provider';

import type { ReactNode } from 'react';
import type { EntityCoreIdentifiableNamed } from '@/api/entitycore/types/shared/global';
import type { IGridDataSource, IGridPage } from '@/features/data-grid/core';
import type { IGridRendererProps } from '@/features/data-grid/react/renderer';

let lastRendererProps: IGridRendererProps<EntityCoreIdentifiableNamed> | undefined;
const renderedProps = (): typeof lastRendererProps => lastRendererProps;

vi.mock('@/ui/hooks/use-workspace', () => ({
  useWorkspace: () => ({ virtualLabId: 'vl', projectId: 'pr' }),
}));
vi.mock('@/features/brain-region-hierarchy/hooks', () => ({
  useWorkspaceHierarchyRegistry: () => ({ selectedBrainRegion: undefined }),
}));
vi.mock('@/features/data-grid/renderers/aggrid/ag-grid-renderer-lazy', () => ({
  AgGridRenderer: (props: IGridRendererProps<EntityCoreIdentifiableNamed>) => {
    lastRendererProps = props;
    return null;
  },
}));
vi.mock('@/ui/segments/mini-detail-view/mini-detail-view', () => ({ MiniDetailView: () => null }));
vi.mock('@/ui/segments/explore/circuit/elements/download-panel', () => ({
  DownloadPanel: () => null,
}));
vi.mock('@/features/brain-region-hierarchy/components/region-banner', () => ({
  PortalRegionBanner: () => null,
}));

const source: IGridDataSource<EntityCoreIdentifiableNamed> = {
  fetch: async (): Promise<IGridPage<EntityCoreIdentifiableNamed>> => ({ rows: [], total: 0 }),
};

function wrap(ui: ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <FlagsProvider flags={defaultFlags}>{ui}</FlagsProvider>
    </QueryClientProvider>
  );
}

function renderGrid(section: (typeof WorkspaceSection)[keyof typeof WorkspaceSection]) {
  const dataType = ExtendedEntitiesTypeDict.Memodel;
  const definition = getEntityGridDefinition(dataType);
  if (!definition) throw new Error('expected memodel grid definition');

  wrap(
    <EntityDataGrid
      definition={definition}
      requireMiniDetailView={false}
      section={section}
      dataType={dataType}
      dataSourceOverride={source}
      mainTableProps={{ selectionType: 'checkbox', onRowsSelected: () => {} }}
    />
  );
}

describe('EntityDataGrid workflow lifecycle gating', () => {
  beforeEach(() => {
    lastRendererProps = undefined;
  });

  it('applies isRowSelectable and gray-out on a workflow picker section', async () => {
    renderGrid(WorkspaceSection.SimulateWorkflow);

    await waitFor(() => expect(lastRendererProps).toBeDefined());
    // isRowSelectable now wraps the lifecycle gate, so assert its behavior rather than identity:
    // draft is blocked, active is allowed.
    expect(lastRendererProps?.isRowSelectable).toBeTypeOf('function');
    expect(
      lastRendererProps?.isRowSelectable?.({
        id: 'd',
        name: 'draft',
        type: ExtendedEntitiesTypeDict.Memodel,
        legacy_id: null,
        lifecycle_status: EntityLifecycleStatus.Draft,
      } as EntityCoreIdentifiableNamed)
    ).toBe(false);
    expect(
      lastRendererProps?.isRowSelectable?.({
        id: 'a',
        name: 'active',
        type: ExtendedEntitiesTypeDict.Memodel,
        legacy_id: null,
        lifecycle_status: EntityLifecycleStatus.Active,
      } as EntityCoreIdentifiableNamed)
    ).toBe(true);
    expect(lastRendererProps?.getRowClass).toBeTypeOf('function');
    expect(
      lastRendererProps?.getRowClass?.({
        id: 'd',
        name: 'draft',
        type: ExtendedEntitiesTypeDict.Memodel,
        legacy_id: null,
        lifecycle_status: EntityLifecycleStatus.Draft,
      } as EntityCoreIdentifiableNamed)
    ).toContain('[&_.ag-cell]:text-neutral-4!');
  });

  it('does not apply lifecycle gating on Data browse', async () => {
    renderGrid(WorkspaceSection.Data);

    await waitFor(() => expect(lastRendererProps).toBeDefined());
    expect(lastRendererProps?.isRowSelectable).toBeUndefined();
    expect(
      lastRendererProps?.getRowClass?.({
        id: 'd',
        name: 'draft',
        type: ExtendedEntitiesTypeDict.Memodel,
        legacy_id: null,
        lifecycle_status: EntityLifecycleStatus.Draft,
      } as EntityCoreIdentifiableNamed)
    ).toBeUndefined();
  });

  it('greys out a circuit over the simulation limit on Simulate only', async () => {
    const largeCircuit = {
      id: 'c',
      name: 'large circuit',
      type: ExtendedEntitiesTypeDict.Circuit,
      legacy_id: null,
      lifecycle_status: EntityLifecycleStatus.Active,
      has_electrical_cell_models: true,
      number_neurons: 425_000,
      target_simulator: 'NEURON',
    } as EntityCoreIdentifiableNamed;

    lastRendererProps = undefined;
    renderGrid(WorkspaceSection.SimulateWorkflow);
    await waitFor(() => expect(renderedProps()).toBeDefined());
    expect(renderedProps()?.isRowSelectable?.(largeCircuit)).toBe(false);
    expect(renderedProps()?.getRowClass?.(largeCircuit)).toContain('[&_.ag-cell]:text-neutral-4!');

    lastRendererProps = undefined;
    renderGrid(WorkspaceSection.ExtractWorkflow);
    await waitFor(() => expect(renderedProps()).toBeDefined());
    expect(renderedProps()?.isRowSelectable?.(largeCircuit)).toBe(true);
    expect(renderedProps()?.getRowClass?.(largeCircuit)).toBeUndefined();
  });
});
