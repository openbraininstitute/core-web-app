import { isNil, isNotNil } from 'es-toolkit';

import {
  NEAR_DWELL_MS,
  NEAR_MARGIN,
  READING_LINE,
  SHEET_RATIO,
} from '@/features/logbook/constants';
import { capNear, sameList } from '@/features/logbook/log/page-stack';

import type { IPageSight } from '@/features/logbook/types';

export const PAGE_HEIGHT_VAR = '--page-h';

/** A page's least height, A4 of its width; set on its section. */
export const SHEET_HEIGHT_VAR = '--sheet-h';

export const sheetHeightOf = (width: number): number => Math.round(width * SHEET_RATIO);

const contentOf = (section: HTMLElement): Element =>
  section.querySelector('[data-sheet-content]') ?? section;

const USER_SCROLL = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const;

const idOf = (element: Element): string | undefined =>
  element instanceof HTMLElement ? element.dataset['pageId'] : undefined;

/** Watches which pages are near the screen, which one is read, and how tall each page is. */
export class PageWatch {
  #root: HTMLElement | null = null;
  #near: IntersectionObserver | null = null;
  #line: IntersectionObserver | null = null;
  #size: ResizeObserver | null = null;
  #order: readonly string[] = [];
  #sight: IPageSight = { near: [], reading: null };
  #pinned: string | null = null;
  #wanted: string | null = null;
  readonly #sections = new Map<string, HTMLElement>();
  readonly #zone = new Set<string>();
  readonly #promoted = new Set<string>();
  readonly #crossing = new Set<string>();
  readonly #timers = new Map<string, ReturnType<typeof setTimeout>>();
  readonly #listeners = new Set<() => void>();

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  readonly snapshot = (): IPageSight => this.#sight;

  readonly setOrder = (order: readonly string[]): void => {
    this.#order = order;
    if (isNotNil(this.#pinned) && !order.includes(this.#pinned)) this.#pinned = null;
    this.#sync();
    this.#publish();
  };

  readonly attach = (root: HTMLElement | null): (() => void) | undefined => {
    if (isNil(root)) return undefined;
    this.#root = root;
    this.#near = new IntersectionObserver(this.#onNear, { root, rootMargin: NEAR_MARGIN });
    this.#line = new IntersectionObserver(this.#onLine, { root, rootMargin: READING_LINE });
    this.#size = new ResizeObserver(this.#onSize);
    for (const kind of USER_SCROLL) root.addEventListener(kind, this.#unpin, { passive: true });
    this.#sync();
    this.#publish();
    return () => {
      for (const kind of USER_SCROLL) root.removeEventListener(kind, this.#unpin);
      this.#near?.disconnect();
      this.#line?.disconnect();
      this.#size?.disconnect();
      this.#near = null;
      this.#line = null;
      this.#size = null;
      this.#root = null;
      this.#sections.clear();
      for (const timer of this.#timers.values()) clearTimeout(timer);
      this.#timers.clear();
    };
  };

  readonly scrollTo = (id: string): void => {
    const section = this.#sections.get(id);
    if (isNil(section) || section.checkVisibility?.() === false) {
      this.#wanted = id;
      return;
    }
    this.#wanted = null;
    section.scrollIntoView({ block: 'start', behavior: 'instant' });
    this.#pinned = id;
    this.#promote(id, true);
    this.#publish();
  };

  #sync(): void {
    if (isNil(this.#root)) return;
    const found = new Map<string, HTMLElement>();
    for (const section of this.#root.querySelectorAll<HTMLElement>('[data-page-id]')) {
      const id = idOf(section);
      if (isNotNil(id)) found.set(id, section);
    }
    for (const [id, section] of this.#sections) {
      if (found.get(id) === section) continue;
      this.#near?.unobserve(section);
      this.#line?.unobserve(section);
      this.#size?.unobserve(contentOf(section));
      this.#sections.delete(id);
      this.#forget(id);
    }
    const added: HTMLElement[] = [];
    for (const [id, section] of found) {
      if (this.#sections.has(id)) continue;
      this.#sections.set(id, section);
      added.push(section);
      this.#size?.observe(contentOf(section));
      this.#near?.observe(section);
      this.#line?.observe(section);
    }
    const sheetHeight = sheetHeightOf(added[0]?.getBoundingClientRect().width ?? 0);
    if (sheetHeight > 0)
      for (const section of added) section.style.setProperty(SHEET_HEIGHT_VAR, `${sheetHeight}px`);
    if (isNotNil(this.#wanted) && this.#sections.has(this.#wanted)) this.scrollTo(this.#wanted);
  }

  #forget(id: string): void {
    clearTimeout(this.#timers.get(id));
    this.#timers.delete(id);
    this.#zone.delete(id);
    this.#promoted.delete(id);
    this.#crossing.delete(id);
  }

  readonly #onNear = (entries: readonly IntersectionObserverEntry[]): void => {
    const first = this.#promoted.size === 0;
    const view = first ? this.#root?.getBoundingClientRect() : undefined;
    const onScreen = (entry: IntersectionObserverEntry): boolean =>
      isNil(view) ||
      view.height === 0 ||
      (entry.boundingClientRect.bottom > view.top && entry.boundingClientRect.top < view.bottom);
    for (const entry of entries) {
      const id = idOf(entry.target);
      if (isNil(id)) continue;
      if (entry.isIntersecting) {
        this.#zone.add(id);
        this.#promote(id, first && onScreen(entry));
      } else {
        this.#zone.delete(id);
        clearTimeout(this.#timers.get(id));
        this.#timers.delete(id);
        this.#promoted.delete(id);
        if (id === this.#pinned) this.#pinned = null;
      }
    }
    this.#publish();
  };

  #promote(id: string, now: boolean): void {
    if (this.#promoted.has(id) || this.#timers.has(id)) return;
    if (now) {
      this.#promoted.add(id);
      return;
    }
    const timer = setTimeout(() => {
      this.#timers.delete(id);
      if (!this.#zone.has(id)) return;
      this.#promoted.add(id);
      this.#publish();
    }, NEAR_DWELL_MS);
    this.#timers.set(id, timer);
  }

  readonly #onLine = (entries: readonly IntersectionObserverEntry[]): void => {
    for (const entry of entries) {
      const id = idOf(entry.target);
      if (isNil(id)) continue;
      if (entry.isIntersecting) this.#crossing.add(id);
      else this.#crossing.delete(id);
    }
    this.#publish();
  };

  readonly #onSize = (entries: readonly ResizeObserverEntry[]): void => {
    const sizes = entries.flatMap((entry) => {
      const page = entry.target.closest('[data-page-id]');
      if (!(page instanceof HTMLElement)) return [];
      const sheetHeight = sheetHeightOf(page.getBoundingClientRect().width);
      const body = page.querySelector('[data-page-body]')?.getBoundingClientRect().height ?? 0;
      return [{ page, sheetHeight, body }];
    });
    for (const { page, sheetHeight, body } of sizes) {
      if (sheetHeight > 0) page.style.setProperty(SHEET_HEIGHT_VAR, `${sheetHeight}px`);
      if (body > 0) page.style.setProperty(PAGE_HEIGHT_VAR, `${Math.round(body)}px`);
    }
    if (isNotNil(this.#wanted)) this.scrollTo(this.#wanted);
  };

  readonly #unpin = (): void => {
    if (isNil(this.#pinned)) return;
    this.#pinned = null;
    this.#publish();
  };

  #publish(): void {
    const crossing = this.#order.find((id) => this.#crossing.has(id));
    const last = this.#sight.reading;
    const kept = isNotNil(last) && this.#order.includes(last) ? last : null;
    const reading = this.#pinned ?? crossing ?? kept;
    const promoted = this.#order.filter((id) => this.#promoted.has(id));
    const near = capNear(promoted, this.#order, reading);
    if (sameList(near, this.#sight.near) && reading === this.#sight.reading) return;
    this.#sight = { near, reading };
    for (const listener of this.#listeners) listener();
  }
}
