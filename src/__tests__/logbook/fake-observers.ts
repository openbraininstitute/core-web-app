import { isNil } from 'es-toolkit';

interface IBox {
  readonly top: number;
  readonly bottom: number;
}

const NO_BOX: IBox = { top: 0, bottom: 0 };

export class FakeIntersectionObserver {
  static all: FakeIntersectionObserver[] = [];
  readonly targets = new Set<Element>();
  readonly root = null;
  readonly rootMargin: string;
  readonly thresholds: readonly number[] = [];
  readonly #callback: IntersectionObserverCallback;

  constructor(callback: IntersectionObserverCallback, options: IntersectionObserverInit = {}) {
    this.#callback = callback;
    this.rootMargin = options.rootMargin ?? '';
    FakeIntersectionObserver.all.push(this);
  }

  observe = (target: Element): void => void this.targets.add(target);
  unobserve = (target: Element): void => void this.targets.delete(target);
  disconnect = (): void => this.targets.clear();
  takeRecords = (): IntersectionObserverEntry[] => [];

  fire(changes: readonly (readonly [Element, boolean, IBox?])[]): void {
    const entries = changes
      .filter(([target]) => this.targets.has(target))
      .map(
        ([target, isIntersecting, box]) =>
          ({
            target,
            isIntersecting,
            boundingClientRect: box ?? NO_BOX,
          }) as IntersectionObserverEntry
      );
    this.#callback(entries, this as unknown as IntersectionObserver);
  }
}

export function observerOf(rootMargin: string): FakeIntersectionObserver {
  const found = FakeIntersectionObserver.all.findLast((item) => item.rootMargin === rootMargin);
  if (isNil(found)) throw new Error(`No observer with margin ${rootMargin}`);
  return found;
}

export function sectionOf(pageId: string): HTMLElement {
  const found = document.querySelector<HTMLElement>(`[data-page-id="${pageId}"]`);
  if (isNil(found)) throw new Error(`No section for ${pageId}`);
  return found;
}
