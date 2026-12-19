import { describe, expect, it } from 'vitest';

import {
  easeInOut,
  FRAME_PADDING,
  locationFrame,
  MIN_FRAME_RADIUS,
} from '@/features/circuit-viewer/morphologies/engine/location-frame';

describe('locationFrame', () => {
  it('is null without points', () => {
    expect(locationFrame([])).toBeNull();
  });
  it('centres on the box and reaches its corners, padded', () => {
    const frame = locationFrame([
      [0, 0, 0],
      [200, 0, 0],
      [100, 20, 0],
    ]);
    expect(frame?.center).toEqual([100, 10, 0]);
    expect(frame?.radius).toBeCloseTo((Math.hypot(200, 20, 0) / 2) * FRAME_PADDING, 6);
  });
  it('shows no less than the least radius, for one location or several close ones', () => {
    expect(locationFrame([[5, 5, 5]])).toEqual({ center: [5, 5, 5], radius: MIN_FRAME_RADIUS });
    expect(
      locationFrame([
        [0, 0, 0],
        [4, 0, 0],
      ])?.radius
    ).toBe(MIN_FRAME_RADIUS);
  });
  it('grows the least radius with the thickest section, so a soma is not filled by its marker', () => {
    expect(locationFrame([[0, 0, 0]], { sectionRadius: 12 })?.radius).toBe(96);
    expect(locationFrame([[0, 0, 0]], { sectionRadius: 1 })?.radius).toBe(MIN_FRAME_RADIUS);
  });
  it('shows no more than the whole-cell fit, which wins over the least radius', () => {
    const wide = [
      [0, 0, 0],
      [5000, 0, 0],
    ] as [number, number, number][];
    expect(locationFrame(wide, { maxRadius: 800 })?.radius).toBe(800);
    expect(locationFrame([[0, 0, 0]], { maxRadius: 20 })?.radius).toBe(20);
  });
  it('takes padding and least radius as options', () => {
    const points = [
      [0, 0, 0],
      [100, 0, 0],
    ] as [number, number, number][];
    expect(locationFrame(points, { padding: 1.5, minRadius: 10 })?.radius).toBe(75);
    expect(locationFrame(points, { minRadius: 90 })?.radius).toBe(90);
  });
});

describe('easeInOut', () => {
  it('runs from 0 to 1, slowly at both ends, and is clamped', () => {
    expect(easeInOut(0)).toBe(0);
    expect(easeInOut(1)).toBe(1);
    expect(easeInOut(0.5)).toBeCloseTo(0.5);
    expect(easeInOut(0.1)).toBeLessThan(0.1);
    expect(easeInOut(0.9)).toBeGreaterThan(0.9);
    expect(easeInOut(-1)).toBe(0);
    expect(easeInOut(2)).toBe(1);
  });
});
