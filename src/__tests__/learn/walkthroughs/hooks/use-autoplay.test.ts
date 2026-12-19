import { act, renderHook } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WALKTHROUGH } from '@/__tests__/learn/walkthroughs/fixture';
import { frameTime, walkthroughFrames } from '@/features/learn/walkthroughs/helpers';
import { useAutoplay } from '@/features/learn/walkthroughs/hooks/use-autoplay';

const frames = walkthroughFrames(WALKTHROUGH);

function usePlayer(visible = true) {
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  const player = useAutoplay({ at, frames, playing, visible, goTo: setAt, setPlaying });
  return { at, setAt, playing, ...player };
}

describe('useAutoplay', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('moves one frame each frame time and stops on the last', () => {
    const { result } = renderHook(() => usePlayer());
    act(() => result.current.toggle());
    expect(result.current.time).toBe(frameTime(frames[0]));
    for (let i = 1; i < frames.length; i += 1) {
      act(() => vi.advanceTimersByTime(frameTime(frames[i - 1])));
      expect(result.current.at).toBe(i);
    }
    act(() => vi.advanceTimersByTime(frameTime(frames[frames.length - 1])));
    expect(result.current.playing).toBe(false);
    expect(result.current.time).toBeNull();
  });

  it('restarts the clock on a frame picked while playing', () => {
    const { result } = renderHook(() => usePlayer());
    act(() => result.current.toggle());
    act(() => vi.advanceTimersByTime(frameTime(frames[0]) - 1));
    act(() => result.current.setAt(1));
    act(() => vi.advanceTimersByTime(frameTime(frames[1]) - 1));
    expect(result.current.at).toBe(1);
    act(() => vi.advanceTimersByTime(1));
    expect(result.current.at).toBe(2);
  });

  it('starts again from the first frame when played on the last', () => {
    const { result } = renderHook(() => usePlayer());
    act(() => result.current.setAt(frames.length - 1));
    act(() => result.current.toggle());
    expect(result.current.at).toBe(0);
    expect(result.current.playing).toBe(true);
  });

  it('holds the clock while its frames are out of sight', () => {
    const { result } = renderHook(() => usePlayer(false));
    act(() => result.current.toggle());
    expect(result.current.time).toBeNull();
    act(() => vi.advanceTimersByTime(60_000));
    expect(result.current.at).toBe(0);
    expect(result.current.playing).toBe(true);
  });

  it('pauses when the tab is hidden', () => {
    const { result } = renderHook(() => usePlayer());
    act(() => result.current.toggle());
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    act(() => document.dispatchEvent(new Event('visibilitychange')));
    hidden.mockRestore();
    expect(result.current.playing).toBe(false);
  });
});
