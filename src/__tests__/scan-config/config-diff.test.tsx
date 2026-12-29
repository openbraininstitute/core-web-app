import { act, renderHook } from '@testing-library/react';
import { createStore, Provider } from 'jotai';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  highlightedEntries,
  resolveEntryHighlightType,
  resolveRootHighlightType,
} from '@/features/scan-config/diff-helpers';
import { useBlockDiff } from '@/features/scan-config/hooks/use-block-diff';
import { useConfigUpdateFlashes } from '@/features/scan-config/hooks/use-config-update-flashes';
import {
  diffStateAtom,
  expandedRootElementsAtom,
  lastConfigUpdateAtom,
} from '@/state/config-highlights';
import { computeLiveDiffs } from '@/utils/diff';

import type { ReactNode } from 'react';

const BEFORE = {
  initialize: { duration: 10, seed: 1 },
  stimuli: { first: { amplitude: 1, delay: 0 }, old: { amplitude: 1 } },
};
const AFTER = {
  initialize: { duration: 20, seed: 1 },
  stimuli: { first: { amplitude: 2, delay: 0 }, added: { amplitude: 1 } },
};

let store = createStore();
const wrapper = ({ children }: { children: ReactNode }) => (
  <Provider store={store}>{children}</Provider>
);

beforeEach(() => {
  store = createStore();
});

describe('the type of a highlight', () => {
  const highlights = [
    { path: ['stimuli', 'added'], type: 'add' as const },
    { path: ['stimuli', 'first', 'amplitude'], type: 'replace' as const },
    { path: ['stimuli', 'first', 'delay'], type: 'add' as const },
    { path: ['recordings', 'gone'], type: 'remove' as const },
    { path: ['recordings', 'new'], type: 'add' as const },
  ];

  it('is "replace" for a mix, else the only type there is', () => {
    expect(resolveRootHighlightType(highlights, 'stimuli')).toBe('replace');
    expect(resolveRootHighlightType(highlights, 'recordings')).toBe('replace');
    expect(resolveRootHighlightType(highlights, 'info')).toBeNull();
    expect(resolveEntryHighlightType(highlights, 'stimuli', 'first')).toBe('replace');
    expect(resolveEntryHighlightType(highlights, 'stimuli', 'added')).toBe('add');
    expect(resolveEntryHighlightType(highlights, 'recordings', 'gone')).toBe('remove');
  });

  it('lists the entries of one type once each', () => {
    expect(highlightedEntries(highlights, 'stimuli', 'add')).toEqual(['added', 'first']);
    expect(highlightedEntries(highlights, 'stimuli', 'add', new Set(['first']))).toEqual(['added']);
  });
});

describe('useBlockDiff', () => {
  const classOf = (field: string, root?: string, entry?: string) =>
    renderHook(() => useBlockDiff(root, entry), { wrapper }).result.current.getFieldDiffClass(
      field
    );

  it('marks the changed fields and no others', () => {
    store.set(diffStateAtom, {
      highlights: [],
      diffs: computeLiveDiffs(BEFORE, AFTER),
      oldConfig: BEFORE,
      expandedRootElements: new Set<string>(),
    });

    expect(classOf('duration', 'initialize')).toBe('diff-highlight-modified');
    expect(classOf('seed', 'initialize')).toBeUndefined();
    expect(classOf('amplitude', 'stimuli', 'first')).toBe('diff-highlight-modified');
    expect(classOf('delay', 'stimuli', 'first')).toBeUndefined();
    expect(classOf('amplitude', 'stimuli', 'added')).toBe('diff-highlight-added');
    expect(classOf('duration')).toBeUndefined();
  });

  it('marks nothing without a diff', () => {
    expect(classOf('duration', 'initialize')).toBeUndefined();
  });
});

describe('useConfigUpdateFlashes', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const mount = () =>
    renderHook(
      () => {
        useConfigUpdateFlashes();
        return useBlockDiff('initialize').getFieldDiffClass('duration');
      },
      { wrapper }
    );
  const update = (oldConfig: object | null, newConfig: object, counter = 1) =>
    act(() =>
      store.set(lastConfigUpdateAtom, {
        oldConfig: oldConfig as Record<string, unknown> | null,
        newConfig: newConfig as Record<string, unknown>,
        counter,
      })
    );

  it('flashes a change for a moment and opens the blocks it is in', () => {
    const { result } = mount();
    update(BEFORE, AFTER);

    expect(result.current).toBe('diff-flash-fast-modified');
    expect([...store.get(expandedRootElementsAtom)]).toEqual(
      expect.arrayContaining(['info', 'initialize', 'stimuli'])
    );

    act(() => vi.advanceTimersByTime(2100));
    expect(result.current).toBeUndefined();
  });

  it('starts the time again for a second change', () => {
    const { result } = mount();
    update(BEFORE, AFTER);
    act(() => vi.advanceTimersByTime(2000));
    update(BEFORE, AFTER, 2);
    act(() => vi.advanceTimersByTime(2000));

    expect(result.current).toBe('diff-flash-fast-modified');
  });

  it.each([
    ['nothing changed', BEFORE],
    ['there is no earlier config', null],
  ])('does not flash when %s', (_, oldConfig) => {
    const { result } = mount();
    update(oldConfig, BEFORE);

    expect(result.current).toBeUndefined();
  });
});
