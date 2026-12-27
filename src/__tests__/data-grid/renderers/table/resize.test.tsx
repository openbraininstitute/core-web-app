import { fireEvent } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { headerOf, placeHeaders, renderTable, SCHEMA, tracksOf } from './table-fixture';

const WIDTHS = { name: 320, species: 200, count: 140, nested: 110, actions: 90 };

afterEach(() => {
  vi.restoreAllMocks();
});

function renderResizable(props?: Parameters<typeof renderTable>[0]) {
  placeHeaders(WIDTHS);
  const { container, controller } = renderTable(props);
  const handle = (id: string) => {
    const found = headerOf(container, id)?.querySelector(`[data-resize="${id}"]`);
    if (!found) throw new Error(`expected a handle on ${id}`);
    return found;
  };
  return {
    container,
    handle,
    header: (id: string) => headerOf(container, id) as HTMLElement,
    tracks: () => tracksOf(container),
    stored: () => controller.store.getSnapshot().columnWidths,
  };
}

const press = (handle: Element) =>
  fireEvent.pointerDown(handle, { button: 0, clientX: 500, pointerId: 1 });
const pull = (handle: Element, by: number) =>
  fireEvent.pointerMove(handle, { clientX: 500 + by, pointerId: 1 });

describe('changing a column width', () => {
  it('shows the new width while dragging and stores it at the end', () => {
    const { handle, stored, tracks } = renderResizable();

    press(handle('count'));
    pull(handle('count'), 25);
    expect(tracks()).toBe('320px 200px 165px 110px minmax(0, 1fr) 90px');
    expect(stored()).toEqual({});

    fireEvent.lostPointerCapture(handle('count'));
    expect(stored()).toEqual({ count: 165 });
    expect(tracks()).toBe('minmax(220px, 2fr) 200px 165px 110px 90px');
  });

  it('stops at the least width of the column', () => {
    const { handle, stored } = renderResizable();

    press(handle('name'));
    pull(handle('name'), -300);
    fireEvent.lostPointerCapture(handle('name'));

    expect(stored()).toEqual({ name: 220 });
  });

  it('stores nothing for a click on the handle', () => {
    const { handle, stored } = renderResizable();

    press(handle('count'));
    fireEvent.lostPointerCapture(handle('count'));

    expect(stored()).toEqual({});
  });

  it('fits the content after a double click', () => {
    const { handle, stored, tracks } = renderResizable();

    fireEvent.doubleClick(handle('count'));

    expect(stored()).toEqual({ count: 160 });
    expect(tracks()).toBe('minmax(220px, 2fr) 200px 160px 110px 90px');
  });

  it('works from the keyboard, faster while the key is held', () => {
    const { header, stored } = renderResizable();

    fireEvent.keyDown(header('count'), { key: 'ArrowRight', altKey: true });
    expect(stored()).toEqual({ count: 142 });

    fireEvent.keyDown(header('count'), { key: 'ArrowRight', altKey: true, repeat: true });
    expect(stored()).toEqual({ count: 143 });

    fireEvent.keyDown(header('count'), { key: 'ArrowLeft', altKey: true });
    expect(stored()).toEqual({ count: 138 });
  });

  it('grows a column pinned right towards the left', () => {
    const { handle, stored } = renderResizable({
      schema: {
        columns: SCHEMA.columns.map((column) =>
          column.id === 'actions' ? { ...column, width: { width: 90 } } : column
        ),
      },
    });

    press(handle('actions'));
    pull(handle('actions'), -30);
    fireEvent.lostPointerCapture(handle('actions'));

    expect(stored()).toEqual({ actions: 120 });
  });

  it('has no handle on a column with a fixed width', () => {
    const { container, header, stored } = renderResizable();

    expect(container.querySelector('[data-resize="actions"]')).toBeNull();
    fireEvent.keyDown(header('actions'), { key: 'ArrowRight', altKey: true });
    expect(stored()).toEqual({});
  });
});
