import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, waitFor } from '@testing-library/react';
import { useMemo } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { createDefaultOperatorRegistry, GridController } from '@/features/data-grid/core';
import { DataGrid, useConnectedController } from '@/features/data-grid/react';
import { CellRendererRegistry } from '@/features/data-grid/react/cell-renderer-registry';
import { AgGridRenderer } from '@/features/data-grid/renderers/aggrid';

import type { IGridDataSource, IGridSchema } from '@/features/data-grid/core';

interface IRow {
  id: string;
  name: string;
}

const SCHEMA: IGridSchema<IRow> = {
  id: 'rows-change',
  getRowId: (r) => r.id,
  columns: [{ id: 'name', header: 'Name', getValue: (r) => r.name }],
};

const dataSource: IGridDataSource<IRow> = {
  fetch: async () => ({ rows: [{ id: 'a', name: 'Alpha' }], total: 1 }),
};

function Listing({
  listKey,
  enabled,
  onRowsChange,
}: {
  listKey: string;
  enabled: boolean;
  onRowsChange: (rows: IRow[]) => void;
}) {
  const controller = useMemo(
    () =>
      new GridController<IRow>({
        schema: SCHEMA,
        context: { dataType: 'test' },
        defaultPageSize: 20,
      }),
    []
  );
  useConnectedController(controller);
  return (
    <DataGrid<IRow>
      controller={controller}
      dataSource={dataSource}
      renderer={AgGridRenderer}
      operators={createDefaultOperatorRegistry()}
      cellRenderers={new CellRendererRegistry()}
      queryKey={['rows-change', listKey]}
      enabled={enabled}
      onRowsChange={onRowsChange}
    />
  );
}

describe('DataGrid onRowsChange', () => {
  it('reports loaded rows, and not the previous query rows kept on screen for a disabled one', async () => {
    const client = new QueryClient();
    const onRowsChange = vi.fn();
    const page = (listKey: string, enabled: boolean) => (
      <QueryClientProvider client={client}>
        <Listing listKey={listKey} enabled={enabled} onRowsChange={onRowsChange} />
      </QueryClientProvider>
    );

    const { rerender } = render(page('a', true));
    await waitFor(() => expect(onRowsChange).toHaveBeenCalledWith([{ id: 'a', name: 'Alpha' }]));

    onRowsChange.mockClear();
    await act(async () => rerender(page('b', false)));

    expect(onRowsChange).not.toHaveBeenCalled();
  });
});
