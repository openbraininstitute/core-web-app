import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { vi } from 'vitest';

import {
  createDefaultOperatorRegistry,
  GridController,
  resolveColumns,
} from '@/features/data-grid/core';
import { CellRendererRegistry } from '@/features/data-grid/react/cell-renderer-registry';
import { useGridState } from '@/features/data-grid/react/use-grid-state';
import { TableRenderer } from '@/features/data-grid/renderers/table/table-renderer';

import type { IGridSchema } from '@/features/data-grid/core';
import type { ICellRendererProps, IGridRendererProps } from '@/features/data-grid/react';

export interface ITestRow {
  id: string;
  name: string;
  species?: string | null;
  count?: number;
  nested?: { value: string };
}

type TTableProps = Partial<IGridRendererProps<ITestRow>>;

export const ROWS: ITestRow[] = [
  { id: 'a', name: 'Alpha', species: 'Mouse', count: 1, nested: { value: 'n1' } },
  { id: 'b', name: 'Beta', species: null, count: 2, nested: { value: 'n2' } },
  { id: 'c', name: 'Gamma', species: 'Rat', count: 3, nested: { value: 'n3' } },
  { id: 'd', name: 'Delta', species: 'Human', count: 4, nested: { value: 'n4' } },
  { id: 'e', name: 'Epsilon', species: 'Mouse', count: 5, nested: { value: 'n5' } },
];

export const SCHEMA: IGridSchema<ITestRow> = {
  id: 'test',
  getRowId: (row) => row.id,
  columns: [
    {
      id: 'name',
      header: 'Name',
      sortable: true,
      getValue: (row) => row.name,
      width: { minWidth: 220, flex: 2 },
    },
    { id: 'species', header: 'Species', sortable: true, getValue: (row) => row.species },
    { id: 'count', header: 'Neurons', align: 'right', field: 'count', width: { width: 140 } },
    { id: 'nested', header: 'Nested', field: 'nested.value', width: { width: 110 } },
    {
      id: 'actions',
      header: 'Actions',
      cellRenderer: 'action',
      pinned: 'right',
      movable: false,
      width: { width: 90, resizable: false },
    },
  ],
};

function ActionCell({ row }: ICellRendererProps<ITestRow>) {
  return (
    <button type="button" data-testid={`action-${row.id}`}>
      <svg data-testid={`action-icon-${row.id}`} aria-hidden="true" />
    </button>
  );
}

export interface ITableOptions extends TTableProps {
  schema?: Partial<IGridSchema<ITestRow>>;
  section?: string;
}

export function createTable({ schema, section = 'table', ...props }: ITableOptions = {}) {
  const controller = new GridController<ITestRow>({
    schema: { ...SCHEMA, ...schema },
    context: { dataType: 'test', section },
    defaultPageSize: 30,
  });
  const columns = resolveColumns(controller.schema, controller.context);
  const operators = createDefaultOperatorRegistry();
  const cellRenderers = new CellRendererRegistry().register('action', ActionCell);
  const queryClient = new QueryClient();

  function Table(changed: TTableProps) {
    return (
      <QueryClientProvider client={queryClient}>
        <TableRenderer<ITestRow>
          controller={controller}
          columns={columns}
          rows={ROWS}
          total={ROWS.length}
          loading={false}
          state={useGridState(controller)}
          operators={operators}
          cellRenderers={cellRenderers}
          {...props}
          {...changed}
        />
      </QueryClientProvider>
    );
  }
  return { controller, Table };
}

export function renderTable(props?: ITableOptions) {
  const { controller, Table } = createTable(props);
  const view = render(<Table />);
  return {
    controller,
    container: view.container,
    update: (changed: TTableProps) => view.rerender(<Table {...changed} />),
  };
}

export const rowOf = (container: Element, id: string) =>
  container.querySelector<HTMLElement>(`[row-id="${id}"]`);

export const cellOf = (container: Element, id: string, column: string) =>
  rowOf(container, id)?.querySelector<HTMLElement>(`[col-id="${column}"]`);

export const headerOf = (container: Element, column: string) =>
  container.querySelector<HTMLElement>(`thead [col-id="${column}"]`);

export const columnIdsOf = (container: Element) =>
  Array.from(container.querySelectorAll('thead [col-id]'), (cell) => cell.getAttribute('col-id'));

export const tracksOf = (container: Element) =>
  container.querySelector('table')?.style.gridTemplateColumns;

const TABLE_LEFT = 100;

export function placeHeaders(widths: Record<string, number>) {
  const widthOf = (cell: Element) => widths[cell.getAttribute('col-id') ?? ''] ?? 48;
  const leftOf = (cell: Element) => {
    const cells = Array.from(cell.parentElement?.children ?? []);
    return cells.slice(0, cells.indexOf(cell)).reduce((sum, before) => sum + widthOf(before), 0);
  };
  vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function (
    this: HTMLElement
  ) {
    return this.matches('thead th') ? leftOf(this) : 0;
  });
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement
  ) {
    const isHeader = this.matches('thead th');
    const left = TABLE_LEFT + (isHeader ? leftOf(this) : 0);
    return { left, width: isHeader ? widthOf(this) : 0 } as DOMRect;
  });
  return (id: string, along = 0) => {
    const header = document.querySelector(`thead [col-id="${id}"]`);
    return header ? TABLE_LEFT + leftOf(header) + along : 0;
  };
}
