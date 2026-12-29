import { beforeEach, describe, expect, it } from 'vitest';

import { FilterValueKind } from '@/features/data-grid/core/domain/filter-model';
import { GridController } from '@/features/data-grid/core/grid-controller';
import { GridActionType } from '@/features/data-grid/core/state/grid-state';
import {
  createDefaultPersistence,
  markSavedViewScript,
} from '@/features/data-grid/react/persistence/storage-persistence';

import type { IGridSchema } from '@/features/data-grid/core/domain/schema';
import type { TGridAction } from '@/features/data-grid/core/state/grid-state';

interface IRow {
  id: string;
}

const STATE_KEY = 'data/test/combined';
const LAYOUT_KEY = 'data/test';

const schema: IGridSchema<IRow> = {
  id: 'test',
  getRowId: (row) => row.id,
  columns: [
    { id: 'name', header: 'Name', filter: { operators: ['ilike'] } },
    { id: 'species', header: 'Species' },
  ],
};

const openListing = () =>
  new GridController<IRow>({
    schema,
    context: { dataType: 'test' },
    instanceKey: STATE_KEY,
    persistence: createDefaultPersistence(LAYOUT_KEY),
    defaultPageSize: 30,
  });

function visit(...actions: TGridAction[]) {
  const controller = openListing();
  for (const action of actions) controller.store.dispatch(action);
  controller.dispose();
}

function isMarked() {
  const controller = openListing();
  const script = markSavedViewScript({
    stateKey: STATE_KEY,
    layoutKey: LAYOUT_KEY,
    first: controller.getServerSnapshot(),
  });
  controller.dispose();
  const parentElement = document.createElement('div');
  new Function('document', script)({ currentScript: { parentElement } });
  return 'saved' in parentElement.dataset;
}

const search: TGridAction = { type: GridActionType.SetFreeTextSearch, text: 'basket' };
const hide: TGridAction = { type: GridActionType.SetHiddenColumns, hidden: ['species'] };
const filter = (text: string): TGridAction => ({
  type: GridActionType.SetFilter,
  columnId: 'name',
  entry: { columnId: 'name', operator: 'ilike', value: { kind: FilterValueKind.Text, text } },
});

describe('markSavedViewScript', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.localStorage.clear();
  });

  it('leaves the first rows in place on a first visit, or when the view is the first one', () => {
    expect(isMarked()).toBe(false);

    visit({ type: GridActionType.SetSelection, ids: ['r1'] });
    expect(window.sessionStorage).not.toHaveLength(0);
    expect(isMarked()).toBe(false);
  });

  it.each([
    ['a search', search],
    ['a filter', filter('x')],
    ['a filter with markup in it', filter('</script><script>')],
    ['a hidden column', hide],
  ])('marks its parent when this browser saved %s', (_, action) => {
    visit(action);

    expect(isMarked()).toBe(true);
  });

  it('cannot close the script element it is written in', () => {
    const { getServerSnapshot } = openListing();
    const first = { ...getServerSnapshot(), freeTextSearch: '</script>' };
    const script = markSavedViewScript({ stateKey: STATE_KEY, layoutKey: LAYOUT_KEY, first });

    expect(script).not.toContain('</script>');
  });
});
