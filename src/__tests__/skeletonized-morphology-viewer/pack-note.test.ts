import { describe, expect, it } from 'vitest';

import { SpinyMorphologyPackNoPackReason } from '@/api/small-scale-simulator/cell-morphology/spiny-morphology-pack';
import { MorphologyPackState } from '@/api/small-scale-simulator/circuit/morphology-pack';
import {
  expectedPackSeconds,
  isPackBuildRunning,
  packNote,
  packShare,
  packWait,
  roughDuration,
} from '@/features/skeletonized-morphology-viewer/pack-note';

import type {
  TSpinyMorphologyPackNoPackReason,
  TSpinyMorphologyPackStatus,
} from '@/api/small-scale-simulator/cell-morphology/spiny-morphology-pack';

describe('what the panes say about the pack', () => {
  const ready: TSpinyMorphologyPackStatus = {
    state: MorphologyPackState.Ready,
    size: 40,
    sha256: 'a',
    parts: { morphology: [0, 8], view: [8, 20], full: [20, 40] },
  };
  const refused = (reason: TSpinyMorphologyPackNoPackReason) =>
    packNote({ state: MorphologyPackState.Refused, reason });

  it('says nothing before Bluenaas answers, while it builds, or once the pack is ready', () => {
    expect(packNote(undefined)).toBeNull();
    expect(packNote({ state: MorphologyPackState.Building })).toBeNull();
    expect(packNote(ready)).toBeNull();
  });

  it('says the pack could not be prepared', () => {
    expect(packNote({ state: MorphologyPackState.Failed })).toBe("Couldn't prepare the morphology");
  });

  it('says why a pack was refused', () => {
    expect(refused(SpinyMorphologyPackNoPackReason.TooLarge)).toMatch(/too large/);
    expect(refused(SpinyMorphologyPackNoPackReason.NoSpines)).toMatch(/no spines/);
    expect(refused(SpinyMorphologyPackNoPackReason.InvalidFile)).toMatch(/can't be read/);
    expect(refused(SpinyMorphologyPackNoPackReason.UnsupportedFormat)).toMatch(
      /legacy format that is no longer supported/
    );
  });
});

describe('the wait for a pack', () => {
  const running = { state: MorphologyPackState.Building } as const;

  it('tells a running build from a queued one', () => {
    expect(isPackBuildRunning(running)).toBe(true);
    expect(isPackBuildRunning({ ...running, queue_position: null })).toBe(true);
    expect(isPackBuildRunning({ ...running, queue_position: 0 })).toBe(false);
    expect(isPackBuildRunning({ state: MorphologyPackState.Failed })).toBe(false);
    expect(isPackBuildRunning(undefined)).toBe(false);
  });

  it('expects a time in proportion to the source file', () => {
    expect(expectedPackSeconds(null)).toBeNull();
    expect(expectedPackSeconds(0)).toBeNull();
    expect(expectedPackSeconds(282e6)).toBeCloseTo(27.56);
    expect(expectedPackSeconds(2e9)).toBeCloseTo(165);
  });

  it('fills the bar fast first, to 90% at the expected time, and never to the end', () => {
    expect(packShare(0, 30)).toBe(0);
    expect(packShare(15, 30)).toBeCloseTo(0.675);
    expect(packShare(30, 30)).toBeCloseTo(0.9);
    expect(packShare(60, 30)).toBeGreaterThan(0.9);
    expect(packShare(120, 30)).toBeLessThan(0.97);
    expect(packShare(10_000, 30)).toBeLessThanOrEqual(0.97);
    expect(packShare(-5, 30)).toBe(0);
  });

  it('rounds the time up to tens of seconds, then minutes', () => {
    expect(roughDuration(2)).toBe('about 10 s');
    expect(roughDuration(21)).toBe('about 30 s');
    expect(roughDuration(60)).toBe('about 1 min');
    expect(roughDuration(165)).toBe('about 3 min');
  });

  it('shows the place in the queue, then the time left, then almost ready', () => {
    expect(packWait({ ...running, queue_position: 0 }, null, 30)).toMatchObject({
      title: 'Preparing the 3D morphology',
      detail: 'Queued, starts next',
      share: 0,
    });
    expect(packWait({ ...running, queue_position: 2 }, null, 30).detail).toBe(
      'Queued behind 2 other morphologies'
    );
    expect(packWait(running, 9, 30)).toMatchObject({ detail: 'about 30 s left' });
    expect(packWait(running, 31, 30)).toMatchObject({ detail: 'Almost ready' });
    expect(packWait(running, null, 30)).toMatchObject({ detail: null, share: null });
    expect(packWait(running, 5, null)).toMatchObject({ detail: null, share: null });
  });
});
