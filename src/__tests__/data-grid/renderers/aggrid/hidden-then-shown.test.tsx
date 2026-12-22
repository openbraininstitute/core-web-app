/**
 * Regression for Cache Components: a page left stays mounted inside a hidden `<Activity>`.
 * AG Grid destroys its grid when hidden and, when shown, rebuilds it from the props of its
 * first render, which for every listing is an empty page still loading. Unlike the columns
 * (hidden-page-columns.test.tsx), jsdom shows this one: no prop changes while the page is
 * hidden, so nothing sends the rows again, and the grid stays empty behind its spinner.
 */
import { act, render, waitFor } from '@testing-library/react';
import { Activity } from 'react';
import { describe, expect, it } from 'vitest';

import {
  createDefaultOperatorRegistry,
  GridController,
  resolveColumns,
} from '@/features/data-grid/core';
import { CellRendererRegistry } from '@/features/data-grid/react/cell-renderer-registry';
import { AgGridRenderer } from '@/features/data-grid/renderers/aggrid';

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

const controller = new GridController<Row>({
  schema: SCHEMA,
  context: { dataType: 'test' },
  defaultPageSize: 20,
});

function view(mode: 'visible' | 'hidden', rows: Row[], loading = false) {
  return (
    <Activity mode={mode}>
      <AgGridRenderer<Row>
        controller={controller}
        columns={resolveColumns(SCHEMA, controller.context)}
        rows={rows}
        total={rows.length}
        loading={loading}
        state={controller.store.getSnapshot()}
        operators={createDefaultOperatorRegistry()}
        cellRenderers={new CellRendererRegistry()}
      />
    </Activity>
  );
}

const ROWS = [{ id: 'a', name: 'Alpha' }];
const shownRow = (container: HTMLElement) => container.querySelector('.ag-row');

describe('AgGridRenderer — hidden by the router, then shown again', () => {
  it('shows its rows again, though it first rendered an empty loading page', async () => {
    const { container, rerender } = render(view('visible', [], true));
    await act(async () => rerender(view('visible', ROWS)));
    await waitFor(() => expect(shownRow(container)).not.toBeNull());

    await act(async () => rerender(view('hidden', ROWS)));
    await act(async () => rerender(view('visible', ROWS)));

    await waitFor(() => expect(shownRow(container)).not.toBeNull());
    // the stale first-render props are a loading page: it must not come back spinning
    expect(container.querySelector('[data-testid="data-grid-loading"]')).toBeNull();
  });
});
