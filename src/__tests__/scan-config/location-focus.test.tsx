import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import {
  indicesOfEntries,
  initialAutoFrame,
  stepAutoFrame,
  useLocationFocus,
} from '@/features/scan-config/components/circuit-viz/morphology-location/use-location-focus';

const located = (...entries: string[]) => new Set(entries);

describe('stepAutoFrame', () => {
  it('does not frame the blocks a viewer opens with, whenever their locations arrive', () => {
    const start = initialAutoFrame(['a', 'b']);
    expect(stepAutoFrame(start, ['a', 'b'], located()).frame).toEqual([]);
    const later = stepAutoFrame(start, ['a', 'b'], located('a', 'b'));
    expect(later.frame).toEqual([]);
    expect(later.state).toBe(start);
  });
  it('frames a block added after, once it first has markers, and never again', () => {
    let { state } = stepAutoFrame(initialAutoFrame(['a']), ['a', 'new'], located('a'));
    // Added, with nothing to show yet: the preview is on its way.
    let step = stepAutoFrame(state, ['a', 'new'], located('a'));
    expect(step.frame).toEqual([]);
    step = stepAutoFrame(step.state, ['a', 'new'], located('a', 'new'));
    expect(step.frame).toEqual(['new']);
    // Its parameters are edited, the sweep moves, it is hidden and shown again: no more framing.
    for (const now of [located('a', 'new'), located('a'), located('a', 'new')]) {
      step = stepAutoFrame(step.state, ['a', 'new'], now);
      expect(step.frame).toEqual([]);
    }
    state = step.state;
    expect(state.get('new')).toBe(true);
  });
  it('waits while a new block is hidden, and frames it when it is shown', () => {
    let step = stepAutoFrame(initialAutoFrame([]), ['x'], located());
    expect(step.frame).toEqual([]);
    step = stepAutoFrame(step.state, ['x'], located('x'));
    expect(step.frame).toEqual(['x']);
  });
  it('frames a new block in the step it appears in when it already has markers', () => {
    expect(stepAutoFrame(initialAutoFrame([]), ['x'], located('x')).frame).toEqual(['x']);
  });
  it('treats a renamed block as the same block', () => {
    const framed = stepAutoFrame(initialAutoFrame([]), ['x'], located('x'));
    const renamed = stepAutoFrame(framed.state, ['y'], located('y'));
    expect(renamed.frame).toEqual([]);
    expect([...renamed.state.keys()]).toEqual(['y']);
    // A block still waiting keeps waiting under its new name.
    const waiting = stepAutoFrame(initialAutoFrame([]), ['x'], located());
    const renamedWaiting = stepAutoFrame(waiting.state, ['y'], located());
    expect(stepAutoFrame(renamedWaiting.state, ['y'], located('y')).frame).toEqual(['y']);
    // An opening block renamed stays settled.
    const opened = stepAutoFrame(initialAutoFrame(['o']), ['p'], located('p'));
    expect(opened.frame).toEqual([]);
  });
  it('forgets a deleted block, so a new one of its name is a new block', () => {
    const framed = stepAutoFrame(initialAutoFrame([]), ['x'], located('x'));
    const gone = stepAutoFrame(framed.state, [], located());
    expect(gone.state.size).toBe(0);
    expect(stepAutoFrame(gone.state, ['x'], located('x')).frame).toEqual(['x']);
  });
});

describe('indicesOfEntries', () => {
  it('finds the markers of the blocks, in order', () => {
    expect(indicesOfEntries(['a', 'b', 'a', 'c'], new Set(['a', 'c']))).toEqual([0, 2, 3]);
    expect(indicesOfEntries(['a'], new Set(['z']))).toEqual([]);
  });
});

describe('useLocationFocus', () => {
  type Props = { entries: string[]; markers: string[] };
  const render = (initial: Props) =>
    renderHook(({ entries, markers }: Props) => useLocationFocus(entries, markers), {
      initialProps: initial,
    });
  it('makes no request on opening, nor when a saved block gets its locations', () => {
    const view = render({ entries: ['a'], markers: [] });
    expect(view.result.current.focus).toBeUndefined();
    view.rerender({ entries: ['a'], markers: ['a', 'a'] });
    expect(view.result.current.focus).toBeUndefined();
    expect(view.result.current.located).toEqual(new Set(['a']));
  });
  it('requests the new block’s markers when they first arrive, and not for later changes', () => {
    const view = render({ entries: ['a'], markers: ['a'] });
    view.rerender({ entries: ['a', 'n'], markers: ['a'] });
    expect(view.result.current.focus).toBeUndefined();
    view.rerender({ entries: ['a', 'n'], markers: ['a', 'n', 'n', 'n'] });
    const request = view.result.current.focus;
    expect(request?.indices).toEqual([1, 2, 3]);
    // A sweep step: the block's markers move to other places in the array.
    view.rerender({ entries: ['a', 'n'], markers: ['n', 'n', 'a', 'n'] });
    view.rerender({ entries: ['a', 'n'], markers: ['a'] });
    view.rerender({ entries: ['a', 'n'], markers: ['a', 'n'] });
    expect(view.result.current.focus).toBe(request);
  });
  it('requests a block’s currently drawn markers for the button, a new request each time', () => {
    const view = render({ entries: ['a', 'b'], markers: ['a', 'b', 'b'] });
    act(() => view.result.current.focusEntry('b'));
    const first = view.result.current.focus;
    expect(first?.indices).toEqual([1, 2]);
    act(() => view.result.current.focusEntry('b'));
    expect(view.result.current.focus).not.toBe(first);
    expect(view.result.current.focus?.indices).toEqual([1, 2]);
  });
  describe('showEntry, the legend button', () => {
    const renderShow = (
      form: Parameters<typeof useLocationFocus>[2],
      props: Props = { entries: ['a', 'b'], markers: ['a', 'b', 'b'] }
    ) =>
      renderHook(({ entries, markers }: Props) => useLocationFocus(entries, markers, form), {
        initialProps: props,
      });

    it('opens the block, then frames it', () => {
      const onOpenBlock = vi.fn();
      const view = renderShow({ onOpenBlock, openEntry: 'a' });
      act(() => view.result.current.showEntry('b'));
      expect(onOpenBlock).toHaveBeenCalledWith('morphology_locations', 'b');
      expect(view.result.current.focus?.indices).toEqual([1, 2]);
    });

    it('only frames a block that is open already', () => {
      const onOpenBlock = vi.fn();
      const view = renderShow({ onOpenBlock, openEntry: 'b' });
      act(() => view.result.current.showEntry('b'));
      expect(onOpenBlock).not.toHaveBeenCalled();
      expect(view.result.current.focus?.indices).toEqual([1, 2]);
    });

    it('only frames without a form to open blocks in', () => {
      const view = renderShow({});
      act(() => view.result.current.showEntry('b'));
      expect(view.result.current.focus?.indices).toEqual([1, 2]);
    });

    it('does not open a block when one is framed on adding it', () => {
      const onOpenBlock = vi.fn();
      const view = renderShow({ onOpenBlock }, { entries: ['a'], markers: ['a'] });
      view.rerender({ entries: ['a', 'n'], markers: ['a', 'n'] });
      expect(view.result.current.focus?.indices).toEqual([1]);
      expect(onOpenBlock).not.toHaveBeenCalled();
    });
  });
});
