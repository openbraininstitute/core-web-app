import { act, render, screen, waitFor } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { makeSelectEntityClickEvent } from '@/ui/segments/mini-detail-view/event';

import type { EntityCoreObjectTypes } from '@/api/entitycore/types';

const { onLoad } = vi.hoisted(() => ({ onLoad: vi.fn() }));

vi.mock('@/ui/segments/mini-detail-view', () => {
  onLoad();
  return {
    MiniDetailViewRenderer: ({
      record,
      isPrivate,
      onClose,
    }: {
      record: EntityCoreObjectTypes;
      isPrivate: boolean;
      onClose: () => void;
    }) => (
      <button type="button" onClick={onClose}>
        {`${record.name} ${isPrivate ? 'private' : 'public'}`}
      </button>
    ),
  };
});

const row = (name: string) => ({ id: name, name }) as unknown as EntityCoreObjectTypes;
const pick = (data: EntityCoreObjectTypes | null) =>
  act(() => makeSelectEntityClickEvent({ display: data !== null, data }));

let runIdle: Array<() => void>;

beforeEach(() => {
  runIdle = [];
  vi.stubGlobal('requestIdleCallback', (run: () => void) => runIdle.push(run));
  vi.stubGlobal('cancelIdleCallback', (handle: number) => runIdle.splice(handle - 1, 1));
});

afterEach(() => {
  vi.resetModules();
  onLoad.mockClear();
});

async function renderPanel() {
  const { MiniDetailView } = await import('@/ui/segments/mini-detail-view/mini-detail-view');
  const { miniDetailViewDisplayAtom } = await import('@/ui/segments/mini-detail-view/event');
  const store = createStore();
  store.set(miniDetailViewDisplayAtom, true);
  return render(
    <Provider store={store}>
      <MiniDetailView
        dataType={ExtendedEntitiesTypeDict.CellMorphology}
        isPrivate={(record) => record.name === 'mine'}
      />
    </Provider>
  );
}

it('loads its content when the browser is idle, before any row is picked', async () => {
  const { container } = await renderPanel();
  expect(onLoad).not.toHaveBeenCalled();

  await act(async () => runIdle[0]());
  await waitFor(() => expect(onLoad).toHaveBeenCalledTimes(1));
  expect(container).toBeEmptyDOMElement();
});

it('shows a row that was picked before its content had loaded', async () => {
  await renderPanel();
  pick(row('mine'));
  expect(await screen.findByText('mine private')).toBeInTheDocument();

  pick(row('theirs'));
  expect(screen.getByText('theirs public')).toBeInTheDocument();
});

it('is empty again after it is closed', async () => {
  const { container } = await renderPanel();
  pick(row('mine'));
  const panel = await screen.findByText('mine private');

  act(() => panel.click());
  expect(container).toBeEmptyDOMElement();
});

it('does not load its content once the page is left', async () => {
  const { unmount } = await renderPanel();
  expect(runIdle).toHaveLength(1);

  unmount();
  expect(runIdle).toHaveLength(0);
});
