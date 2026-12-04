import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { NEAR_DWELL_MS, NEAR_MARGIN, READING_LINE } from '@/features/logbook/constants';
import { PAGE_HEIGHT_VAR, PageWatch, SHEET_HEIGHT_VAR } from '@/features/logbook/log/page-watch';

import { FakeIntersectionObserver, observerOf } from './fake-observers';

class FakeResizeObserver {
  static last: FakeResizeObserver | null = null;
  readonly #callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) {
    this.#callback = callback;
    FakeResizeObserver.last = this;
  }
  observe = (): void => undefined;
  unobserve = (): void => undefined;
  disconnect = (): void => undefined;
  resize(target: Element, blockSize: number): void {
    const entry = { target, borderBoxSize: [{ blockSize }], contentRect: { height: blockSize } };
    this.#callback([entry as unknown as ResizeObserverEntry], this as unknown as ResizeObserver);
  }
}

const section = (id: string): HTMLElement => {
  const element = document.createElement('section');
  element.dataset['pageId'] = id;
  return element;
};

let watch: PageWatch;
let root: HTMLElement;
let detach: (() => void) | undefined;
const pages = { main: section('main'), a: section('a'), b: section('b'), c: section('c') };

beforeEach(() => {
  vi.useFakeTimers();
  FakeIntersectionObserver.all = [];
  vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  watch = new PageWatch();
  root = document.createElement('div');
  root.append(...Object.values(pages));
  detach = watch.attach(root);
  watch.setOrder(['main', 'a', 'b', 'c']);
});

afterEach(() => {
  detach?.();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test('the first pages near the screen open at once; a page scrolled to waits to stay near', () => {
  const near = observerOf(NEAR_MARGIN);
  near.fire([
    [pages.main, true],
    [pages.a, true],
  ]);
  expect(watch.snapshot().near).toEqual(['main', 'a']);

  near.fire([[pages.b, true]]);
  expect(watch.snapshot().near).toEqual(['main', 'a']);
  vi.advanceTimersByTime(NEAR_DWELL_MS);
  expect(watch.snapshot().near).toEqual(['main', 'a', 'b']);

  near.fire([
    [pages.c, true],
    [pages.main, false],
  ]);
  near.fire([[pages.c, false]]);
  vi.advanceTimersByTime(NEAR_DWELL_MS);
  expect(watch.snapshot().near).toEqual(['a', 'b']);
});

test('the page read is the one on the reading line; a gap keeps the last one', () => {
  const line = observerOf(READING_LINE);
  line.fire([[pages.a, true]]);
  expect(watch.snapshot().reading).toBe('a');
  line.fire([[pages.a, false]]);
  expect(watch.snapshot().reading).toBe('a');
  line.fire([[pages.b, true]]);
  expect(watch.snapshot().reading).toBe('b');
});

test('a jump keeps its page as the one read until a person scrolls', () => {
  const scrolled = vi.fn();
  pages.c.scrollIntoView = scrolled;
  watch.scrollTo('c');
  expect(scrolled).toHaveBeenCalledWith({ block: 'start', behavior: 'instant' });
  const line = observerOf(READING_LINE);
  line.fire([[pages.b, true]]);
  expect(watch.snapshot().reading).toBe('c');
  root.dispatchEvent(new Event('wheel'));
  expect(watch.snapshot().reading).toBe('b');
});

test('a jump to a page not drawn yet happens once its section is there', () => {
  const late = section('late');
  late.scrollIntoView = vi.fn();
  watch.scrollTo('late');
  root.append(late);
  watch.setOrder(['main', 'a', 'b', 'c', 'late']);
  expect(late.scrollIntoView).toHaveBeenCalled();
});

test("a page's least height (A4 of its width) and drawn height go onto its section", () => {
  const content = document.createElement('div');
  content.setAttribute('data-sheet-content', '');
  const body = document.createElement('div');
  body.setAttribute('data-page-body', '');
  content.append(body);
  pages.a.append(content);
  pages.a.getBoundingClientRect = () => ({ width: 840 }) as DOMRect;
  let height = 812.4;
  body.getBoundingClientRect = () => ({ height }) as DOMRect;
  FakeResizeObserver.last?.resize(content, 1300);
  expect(pages.a.style.getPropertyValue(PAGE_HEIGHT_VAR)).toBe('812px');
  expect(pages.a.style.getPropertyValue(SHEET_HEIGHT_VAR)).toBe('1188px');
  height = 0;
  FakeResizeObserver.last?.resize(content, 1300);
  expect(pages.a.style.getPropertyValue(PAGE_HEIGHT_VAR)).toBe('812px');
});

test('a page jumped to stops being the page read once it is scrolled far away, by any means', () => {
  pages.main.scrollIntoView = vi.fn();
  watch.scrollTo('main');
  const near = observerOf(NEAR_MARGIN);
  const line = observerOf(READING_LINE);
  near.fire([[pages.main, true]]);
  line.fire([[pages.c, true]]);
  expect(watch.snapshot().reading).toBe('main');
  near.fire([[pages.main, false]]);
  expect(watch.snapshot().reading).toBe('c');
});

test('on opening, the page on screen opens at once and the ones around it after the dwell', () => {
  root.getBoundingClientRect = () => ({ top: 0, bottom: 800, height: 800 }) as DOMRect;
  observerOf(NEAR_MARGIN).fire([
    [pages.main, true, { top: -1400, bottom: -200 }],
    [pages.a, true, { top: -176, bottom: 1012 }],
    [pages.b, true, { top: 1036, bottom: 2224 }],
  ]);
  expect(watch.snapshot().near).toEqual(['a']);
  vi.advanceTimersByTime(NEAR_DWELL_MS);
  expect(watch.snapshot().near).toEqual(['main', 'a', 'b']);
});

test('a page jumped to opens at once, without the near dwell', () => {
  observerOf(NEAR_MARGIN).fire([[pages.main, true]]);
  pages.c.scrollIntoView = vi.fn();
  watch.scrollTo('c');
  expect(watch.snapshot().near).toEqual(['main', 'c']);
});

test('a page read that leaves the list (deleted, then freed) is no longer the page read', () => {
  pages.b.scrollIntoView = vi.fn();
  watch.scrollTo('b');
  observerOf(READING_LINE).fire([[pages.a, true]]);
  observerOf(READING_LINE).fire([[pages.a, false]]);
  expect(watch.snapshot().reading).toBe('b');
  pages.b.remove();
  watch.setOrder(['main', 'a', 'c']);
  expect(watch.snapshot().reading).toBeNull();
  observerOf(READING_LINE).fire([[pages.c, true]]);
  expect(watch.snapshot().reading).toBe('c');
});

test('a new page gets its real least height when it is added, before any resize report', () => {
  const late = section('late');
  late.getBoundingClientRect = () => ({ width: 798 }) as DOMRect;
  root.append(late);
  watch.setOrder(['main', 'a', 'b', 'c', 'late']);
  expect(late.style.getPropertyValue(SHEET_HEIGHT_VAR)).toBe('1129px');
});

test('a jump to a hidden page (a file shown over the pages) waits until the pages show again', () => {
  const content = document.createElement('div');
  content.setAttribute('data-sheet-content', '');
  pages.b.append(content);
  let shown = false;
  pages.b.checkVisibility = () => shown;
  pages.b.scrollIntoView = vi.fn();
  watch.scrollTo('b');
  expect(pages.b.scrollIntoView).not.toHaveBeenCalled();
  expect(watch.snapshot()).toEqual({ near: [], reading: null });
  shown = true;
  FakeResizeObserver.last?.resize(content, 1300);
  expect(pages.b.scrollIntoView).toHaveBeenCalledWith({ block: 'start', behavior: 'instant' });
  expect(watch.snapshot()).toEqual({ near: ['b'], reading: 'b' });
});
