import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  BACKGROUNDS,
  BRAIN_BACKGROUND_KEY,
  BrainBackground,
  DEFAULT_BRAIN_BACKGROUND,
} from '@/features/brain-atlas-viewer/constants';
import { useBrainBackground } from '@/features/brain-atlas-viewer/hooks/use-brain-background';

const store = (value: string) =>
  window.localStorage.setItem(BRAIN_BACKGROUND_KEY, JSON.stringify(value));

describe('useBrainBackground', () => {
  beforeEach(() => window.localStorage.removeItem(BRAIN_BACKGROUND_KEY));
  afterEach(() => window.localStorage.removeItem(BRAIN_BACKGROUND_KEY));

  it('uses the background chosen on an earlier visit', () => {
    store(BrainBackground.Black);
    const { result } = renderHook(() => useBrainBackground());

    expect(result.current).toMatchObject({
      name: BrainBackground.Black,
      settings: BACKGROUNDS[BrainBackground.Black],
    });
  });

  it('stores a choice and shows it everywhere at once', () => {
    const first = renderHook(() => useBrainBackground());
    const second = renderHook(() => useBrainBackground());

    act(() => first.result.current.choose(BrainBackground.Blue));

    expect(second.result.current.name).toBe(BrainBackground.Blue);
    expect(window.localStorage.getItem(BRAIN_BACKGROUND_KEY)).toBe('"blue"');
  });

  it('uses the default for a value it does not know', () => {
    store('purple');
    const { result } = renderHook(() => useBrainBackground());

    expect(result.current.name).toBe(DEFAULT_BRAIN_BACKGROUND);
  });
});
