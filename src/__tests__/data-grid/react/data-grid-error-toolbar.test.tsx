import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { createDefaultOperatorRegistry, GridController } from '@/features/data-grid/core';
import { DataGrid } from '@/features/data-grid/react';
import { CellRendererRegistry } from '@/features/data-grid/react/cell-renderer-registry';
import { AgGridRenderer } from '@/features/data-grid/renderers/aggrid';

import type { IGridDataSource, IGridSchema } from '@/features/data-grid/core';

interface IRow {
  id: string;
}

const SCHEMA: IGridSchema<IRow> = {
  id: 'error-toolbar',
  getRowId: (r) => r.id,
  columns: [{ id: 'id', header: 'Id', getValue: (r) => r.id }],
};

const failing: IGridDataSource<IRow> = {
  fetch: async () => {
    throw new Error('listing down');
  },
};

describe('DataGrid on a failed listing', () => {
  it('keeps the toolbar above the error', async () => {
    const controller = new GridController<IRow>({
      schema: SCHEMA,
      context: { dataType: 'test' },
      defaultPageSize: 20,
    });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <DataGrid<IRow>
          controller={controller}
          dataSource={failing}
          renderer={AgGridRenderer}
          operators={createDefaultOperatorRegistry()}
          cellRenderers={new CellRendererRegistry()}
          queryKey={['error-toolbar']}
          queryOptions={{ retry: false }}
          renderError={() => <p>Could not load</p>}
          toolbarSlots={{ action: <button type="button">Open JupyterHub</button> }}
        />
      </QueryClientProvider>
    );
    expect(await screen.findByText('Could not load')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open JupyterHub' })).toBeInTheDocument();
  });
});
