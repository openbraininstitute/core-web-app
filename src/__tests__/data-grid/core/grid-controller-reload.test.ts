import { beforeEach, describe, expect, it } from 'vitest';

import { FilterValueKind } from '@/features/data-grid/core/domain/filter-model';
import { GridController } from '@/features/data-grid/core/grid-controller';
import { GridActionType } from '@/features/data-grid/core/state/grid-state';
import {
  createDefaultPersistence,
  createSelectionPersistence,
} from '@/features/data-grid/react/persistence/storage-persistence';

import type { IGridSchema } from '@/features/data-grid/core/domain/schema';
import type { TGridAction } from '@/features/data-grid/core/state/grid-state';

interface IRow {
  id: string;
}

const schema: IGridSchema<IRow> = {
  id: 'reload',
  getRowId: (row) => row.id,
  columns: [
    { id: 'name', header: 'Name', filter: { operators: ['ilike'] } },
    { id: 'owner', header: 'Owner', filter: { operators: ['ilike'], keepsSelection: true } },
  ],
};

const makeController = (selectionKey?: string) =>
  new GridController<IRow>({
    schema,
    context: { dataType: 'reload' },
    instanceKey: 'reload',
    persistence: createDefaultPersistence('reload', selectionKey),
    defaultPageSize: 20,
  });

const filterOn = (columnId: string, keepSelection = false) =>
  ({
    type: GridActionType.SetFilter,
    columnId,
    entry: { columnId, operator: 'ilike', value: { kind: FilterValueKind.Text, text: 'x' } },
    keepSelection,
  }) as const;

const select = (id: string): TGridAction => ({ type: GridActionType.SetSelection, ids: [id] });

beforeEach(() => {
  window.sessionStorage.clear();
  for (const key of ['basket', 'project-a', 'project-b'])
    createSelectionPersistence(key).clear?.('reload');
});

describe('a grid shown again after another copy of it changed', () => {
  it('drops the selection when the filters changed', () => {
    const hidden = makeController();
    hidden.store.dispatch(select('r1'));
    hidden.dispose();
    const other = makeController();
    other.store.dispatch(filterOn('name'));
    other.dispose();

    hidden.connect();

    expect(Object.keys(hidden.store.getSnapshot().filters)).toEqual(['name']);
    expect(hidden.store.getSnapshot().selection).toEqual([]);
    hidden.dispose();
  });

  it('keeps the selection when only the page or a filter that keeps it changed', () => {
    const hidden = makeController();
    hidden.store.dispatch(select('r1'));
    hidden.dispose();
    const other = makeController();
    other.store.dispatch(filterOn('owner', true));
    other.store.dispatch({ type: GridActionType.SetPage, page: 2 });
    other.dispose();

    hidden.connect();

    expect(hidden.store.getSnapshot().page).toBe(2);
    expect(hidden.store.getSnapshot().selection).toEqual(['r1']);
    hidden.dispose();
  });

  it('takes the shared selection picked under the new filters', () => {
    const hidden = makeController('basket');
    hidden.store.dispatch(select('r1'));
    hidden.dispose();
    const other = makeController('basket');
    other.store.dispatch(filterOn('name'));
    other.store.dispatch(select('r2'));
    other.dispose();

    hidden.connect();

    expect(hidden.store.getSnapshot().selection).toEqual(['r2']);
    hidden.dispose();
  });

  it('drops the stored selection of a project when another project changed the filters', () => {
    const hidden = makeController('project-a');
    hidden.store.dispatch(select('r1'));
    hidden.dispose();
    const other = makeController('project-b');
    other.store.dispatch(filterOn('name'));
    other.dispose();

    hidden.connect();

    expect(hidden.store.getSnapshot().selection).toEqual([]);
    hidden.dispose();
  });
});

describe('a new grid with a stored selection', () => {
  it.each([
    ['drops it when another project changed the filters', filterOn('name'), []],
    ['keeps it when that filter keeps the selection', filterOn('owner', true), ['r1']],
    ['keeps it when only the page changed', { type: GridActionType.SetPage, page: 2 }, ['r1']],
  ] as Array<[string, TGridAction, string[]]>)('%s', (_name, action, selection) => {
    const first = makeController('project-a');
    first.store.dispatch(filterOn('name'));
    first.store.dispatch({ type: GridActionType.SetFilter, columnId: 'name', entry: null });
    first.store.dispatch(select('r1'));
    first.dispose();
    const other = makeController('project-b');
    other.store.dispatch(action);
    other.dispose();

    const again = makeController('project-a');

    expect(again.store.getSnapshot().selection).toEqual(selection);
    again.dispose();
  });
});

describe('a grid that starts from what the server drew', () => {
  it('knows whether this browser saved another query', () => {
    const first = makeController();
    expect(first.hasSavedQuery).toBe(false);
    first.store.dispatch(select('r1'));
    first.store.dispatch({ type: GridActionType.SetHiddenColumns, hidden: ['owner'] });
    first.dispose();

    const again = makeController();
    expect(again.hasSavedQuery).toBe(false);
    again.store.dispatch(filterOn('name'));
    again.dispose();

    const filtered = makeController();
    expect(filtered.hasSavedQuery).toBe(true);
    expect(filtered.store.getSnapshot().filters).toHaveProperty('name');
    expect(filtered.getServerSnapshot()).toEqual(first.getServerSnapshot());
    expect(filtered.getServerSnapshot().filters).toEqual({});
    filtered.dispose();
  });
});
