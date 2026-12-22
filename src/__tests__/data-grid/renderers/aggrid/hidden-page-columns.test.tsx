/**
 * Regression: Next.js Cache Components keeps a page you leave mounted in a hidden
 * `<Activity>`. ag-grid-react rebuilds its grid from its first render's props when that page
 * shows again, so in the browser a column the user hid after the first render came back. jsdom
 * hides that (the grid applies the queued column change late), so the test pins the remount.
 */
import { act, render, waitFor } from '@testing-library/react';
import { Activity } from 'react';
import { beforeAll, describe, expect, it } from 'vitest';

import {
  createDefaultOperatorRegistry,
  GridActionType,
  GridController,
} from '@/features/data-grid/core';
import { AgGridRenderer } from '@/features/data-grid/renderers/aggrid';

import type { IColumnModel, IGridSchema } from '@/features/data-grid/core';
import type { CellRendererRegistry } from '@/features/data-grid/react';

interface Row {
  id: string;
  name: string;
}

const COLUMNS: Array<IColumnModel<Row>> = [
  { id: 'name', header: 'Name', getValue: (r) => r.name },
  { id: 'region', header: 'Region', getValue: () => '' },
];

const SCHEMA: IGridSchema<Row> = { id: 'hidden-page', getRowId: (r) => r.id, columns: COLUMNS };

function renderPage(controller: GridController<Row>, mode: 'visible' | 'hidden') {
  return (
    <Activity mode={mode}>
      <AgGridRenderer<Row>
        controller={controller}
        columns={controller.resolvedColumns()}
        rows={[{ id: '1', name: 'c1' }]}
        total={1}
        loading={false}
        state={controller.store.getSnapshot()}
        operators={createDefaultOperatorRegistry()}
        cellRenderers={{} as CellRendererRegistry}
      />
    </Activity>
  );
}

function gridId(container: HTMLElement): string | null {
  return container.querySelector('[grid-id]')?.getAttribute('grid-id') ?? null;
}

function headerIds(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll('.ag-header-cell[col-id]')).map(
    (el) => el.getAttribute('col-id') as string
  );
}

/** jsdom lays out no columns at 0x0. */
function installLayout(width = 1200, height = 600) {
  for (const [prop, value] of [
    ['offsetWidth', width],
    ['clientWidth', width],
    ['offsetHeight', height],
    ['clientHeight', height],
  ] as const) {
    Object.defineProperty(HTMLElement.prototype, prop, { configurable: true, get: () => value });
  }
  HTMLElement.prototype.getBoundingClientRect = () =>
    ({ x: 0, y: 0, top: 0, left: 0, right: width, bottom: height, width, height }) as DOMRect;
}

describe('a grid on a page kept mounted while hidden', () => {
  beforeAll(() => installLayout());

  it('builds a new grid with the current columns when the page shows again', async () => {
    const controller = new GridController<Row>({
      schema: SCHEMA,
      context: { dataType: 'hidden-page' },
      defaultPageSize: 10,
    });
    const { container, rerender } = render(renderPage(controller, 'visible'));
    await waitFor(() => expect(headerIds(container)).toEqual(['name', 'region']));

    await act(async () => {
      controller.store.dispatch({ type: GridActionType.SetHiddenColumns, hidden: ['region'] });
      rerender(renderPage(controller, 'visible'));
    });
    await waitFor(() => expect(headerIds(container)).toEqual(['name']));

    const before = gridId(container);

    await act(async () => rerender(renderPage(controller, 'hidden')));
    await act(async () => rerender(renderPage(controller, 'visible')));

    await waitFor(() => expect(gridId(container)).not.toBe(before));
    expect(headerIds(container)).toEqual(['name']);
  });
});
