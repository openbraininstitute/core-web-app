import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  createDefaultOperatorRegistry,
  createInitialState,
  GridController,
  resolveColumns,
} from '@/features/data-grid/core';
import { CellRendererRegistry } from '@/features/data-grid/react/cell-renderer-registry';
import { AgGridRenderer } from '@/features/data-grid/renderers/aggrid';

import type { ReactNode } from 'react';
import type { IGridSchema } from '@/features/data-grid/core';

interface Row {
  id: string;
  name: string;
}

const SCHEMA: IGridSchema<Row> = {
  id: 'test',
  getRowId: (r) => r.id,
  columns: [{ id: 'name', header: 'Name', getValue: (r) => r.name }],
};

function renderEmptyGrid(noRowsOverlay?: ReactNode) {
  const controller = new GridController<Row>({
    schema: SCHEMA,
    context: { dataType: 'test' },
    defaultPageSize: 20,
  });
  return render(
    <AgGridRenderer<Row>
      controller={controller}
      columns={resolveColumns(SCHEMA, controller.context)}
      rows={[]}
      total={0}
      loading={false}
      state={createInitialState(SCHEMA, controller.context, 20)}
      operators={createDefaultOperatorRegistry()}
      cellRenderers={new CellRendererRegistry()}
      noRowsOverlay={noRowsOverlay}
    />
  );
}

describe('AgGridRenderer no-rows overlay', () => {
  it('shows the given content when there are no rows', async () => {
    renderEmptyGrid(<p data-testid="custom-empty">Nothing here</p>);

    expect(await screen.findByTestId('custom-empty')).toHaveTextContent('Nothing here');
    expect(screen.queryByText('No entities to show')).toBeNull();
  });

  it('keeps the grid text without it', async () => {
    renderEmptyGrid();

    expect(await screen.findByText('No entities to show')).toBeInTheDocument();
  });
});
