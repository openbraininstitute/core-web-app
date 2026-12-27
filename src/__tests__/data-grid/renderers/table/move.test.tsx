import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  columnIdsOf,
  headerOf,
  placeHeaders,
  renderTable,
  SCHEMA,
  tracksOf,
} from './table-fixture';

const WIDTHS = { name: 300, species: 200, count: 140, nested: 110, actions: 90 };
const DECLARED = SCHEMA.columns.map(({ id }) => id);
const MOVED = ['species', 'name', 'count', 'nested', 'actions'];

const animate = vi.fn(() => ({ cancel: vi.fn() }));

beforeEach(() => {
  Object.assign(Element.prototype, { animate });
});
afterEach(() => {
  vi.restoreAllMocks();
  animate.mockClear();
  Reflect.deleteProperty(Element.prototype, 'animate');
});

function renderMovable(props?: Parameters<typeof renderTable>[0]) {
  const at = placeHeaders(WIDTHS);
  const { container, controller } = renderTable(props);
  return {
    at,
    header: (id: string) => headerOf(container, id) as HTMLElement,
    shown: () => columnIdsOf(container),
    tracks: () => tracksOf(container),
    stored: () => controller.store.getSnapshot().columnOrder,
    sort: () => controller.store.getSnapshot().sort,
  };
}

const press = (header: Element, clientX: number) =>
  fireEvent.pointerDown(header, { button: 0, clientX, clientY: 20, pointerId: 1, isPrimary: true });
const drag = (clientX: number) =>
  fireEvent.pointerMove(window, { clientX, clientY: 20, pointerId: 1 });
const release = () => fireEvent.pointerUp(window, { pointerId: 1 });
const ghost = () => screen.queryByTestId('data-grid-column-ghost');

describe('moving a column', () => {
  it('moves it live under the pointer and stores the order at the end', () => {
    const { at, header, shown, stored } = renderMovable();
    const before = stored();

    press(header('species'), at('species', 60));
    drag(at('species', 50));
    expect(ghost()).toHaveTextContent('Species');
    drag(at('name', 140));
    expect(shown()).toEqual(MOVED);
    expect(stored()).toEqual(before);
    expect(animate).toHaveBeenCalled();

    release();
    expect(ghost()).toBeNull();
    expect(stored()).toEqual(MOVED);
    expect(shown()).toEqual(MOVED);
  });

  it('takes a movement of up to four pixels for a click', () => {
    const { at, header, shown, sort } = renderMovable();

    press(header('species'), at('species', 60));
    drag(at('species', 56));
    release();
    fireEvent.click(screen.getByTitle('Species'));

    expect(ghost()).toBeNull();
    expect(shown()).toEqual(DECLARED);
    expect(sort()).toHaveLength(1);
  });

  it('does not sort when the pointer is let go over the header', () => {
    const { at, header, sort } = renderMovable();

    press(header('species'), at('species', 60));
    drag(at('species', 40));
    release();
    fireEvent.click(screen.getByTitle('Species'));
    expect(sort()).toEqual([]);

    fireEvent.click(screen.getByTitle('Species'));
    expect(sort()).toHaveLength(1);
  });

  it('goes back to the stored order after Escape', () => {
    const { at, header, shown, stored } = renderMovable();
    const before = stored();

    press(header('species'), at('species', 60));
    drag(at('name', 140));
    expect(shown()).toEqual(MOVED);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(shown()).toEqual(DECLARED);
    release();
    expect(stored()).toEqual(before);
  });

  it('goes one place further with shift and an arrow', () => {
    const { header, shown, stored } = renderMovable();

    fireEvent.keyDown(header('species'), { key: 'ArrowLeft', shiftKey: true });
    expect(stored()).toEqual(MOVED);
    expect(shown()).toEqual(MOVED);

    fireEvent.keyDown(header('species'), { key: 'ArrowRight', ctrlKey: true });
    expect(stored()).toEqual(DECLARED);
  });

  it('leaves pinned and locked columns where they are', () => {
    const { at, header, shown } = renderMovable({
      schema: {
        columns: SCHEMA.columns.map((column) =>
          column.id === 'nested' ? { ...column, movable: false } : column
        ),
      },
    });

    for (const id of ['actions', 'nested']) {
      press(header(id), at(id, 10));
      drag(at('name', 10));
      expect(ghost()).toBeNull();
      release();
      fireEvent.keyDown(header(id), { key: 'ArrowLeft', shiftKey: true });
      expect(shown()).toEqual(DECLARED);
    }
  });

  it('scrolls on while the pointer rests at the edge', () => {
    vi.useFakeTimers();
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(500);
    vi.spyOn(window, 'getComputedStyle').mockReturnValue({
      scrollPaddingLeft: '0px',
      scrollPaddingRight: '90px',
    } as CSSStyleDeclaration);
    const { at, header } = renderMovable();
    const scroll = document.querySelector('.table-scrollbar') as HTMLElement;

    press(header('name'), at('name', 60));
    drag(480);
    act(() => vi.advanceTimersByTime(200));
    expect(scroll.scrollLeft).toBe(35);

    drag(300);
    act(() => vi.advanceTimersByTime(300));
    expect(scroll.scrollLeft).toBe(35);
    release();
    vi.useRealTimers();
  });
});

describe('the arrow keys in the header', () => {
  it('walk from column to column', () => {
    const { header } = renderMovable();
    header('name').focus();

    fireEvent.keyDown(header('name'), { key: 'ArrowRight' });
    expect(header('species')).toContainElement(document.activeElement as HTMLElement);

    fireEvent.keyDown(document.activeElement as Element, { key: 'ArrowLeft' });
    expect(header('name')).toContainElement(document.activeElement as HTMLElement);
  });
});
