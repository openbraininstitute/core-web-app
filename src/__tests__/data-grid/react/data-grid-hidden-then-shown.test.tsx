import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, waitFor } from '@testing-library/react';
import { Activity, useEffect, useMemo } from 'react';
import { describe, expect, it } from 'vitest';

import { createDefaultOperatorRegistry, GridController } from '@/features/data-grid/core';
import { DataGrid } from '@/features/data-grid/react';
import { CellRendererRegistry } from '@/features/data-grid/react/cell-renderer-registry';
import { AgGridRenderer } from '@/features/data-grid/renderers/aggrid';

import type { IGridDataSource, IGridSchema } from '@/features/data-grid/core';

interface Row {
  id: string;
  name: string;
}

const SCHEMA: IGridSchema<Row> = {
  id: 'test',
  getRowId: (r) => r.id,
  columns: [{ id: 'name', header: 'Name', getValue: (r) => r.name }],
};

const dataSource: IGridDataSource<Row> = {
  fetch: async () => ({ rows: [{ id: 'a', name: 'Alpha' }], total: 1 }),
};

function Listing() {
  const controller = useMemo(
    () =>
      new GridController<Row>({
        schema: SCHEMA,
        context: { dataType: 'test' },
        defaultPageSize: 20,
      }),
    []
  );
  useEffect(() => controller.connect(), [controller]);
  return (
    <DataGrid<Row>
      controller={controller}
      dataSource={dataSource}
      renderer={AgGridRenderer}
      operators={createDefaultOperatorRegistry()}
      cellRenderers={new CellRendererRegistry()}
      queryKey={['test-listing']}
    />
  );
}

describe('DataGrid — hidden by the router, then shown again', () => {
  it('shows its rows again', async () => {
    const client = new QueryClient();
    const page = (mode: 'visible' | 'hidden') => (
      <QueryClientProvider client={client}>
        <Activity mode={mode}>
          <Listing />
        </Activity>
      </QueryClientProvider>
    );

    const { container, rerender } = render(page('visible'));
    await waitFor(() => expect(container.querySelector('.ag-row')).not.toBeNull());

    await act(async () => rerender(page('hidden')));
    await act(async () => rerender(page('visible')));

    await waitFor(() => expect(container.querySelector('.ag-row')).not.toBeNull());
  });
});
