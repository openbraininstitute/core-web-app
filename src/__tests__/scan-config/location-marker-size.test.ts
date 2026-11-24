import { describe, expect, it } from 'vitest';

import { BEAD_BULGE, markerLimits } from '@/features/circuit-viewer/morphologies/engine/electrodes';
import {
  clampMorphologyLocationRadius,
  MORPHOLOGY_LOCATION_RADIUS_STEPS,
  morphologyLocationRadiusFromStep,
  morphologyLocationRadiusToStep,
} from '@/features/scan-config/components/color-by/use-viewer-config';

describe('the location marker size', () => {
  it('reaches 0.25 and 2 at the ends of the slider', () => {
    expect(morphologyLocationRadiusFromStep(0)).toBe(0.25);
    expect(morphologyLocationRadiusFromStep(MORPHOLOGY_LOCATION_RADIUS_STEPS)).toBe(2);
  });
  it('grows with the slider and survives a round trip', () => {
    let last = 0;
    for (let step = 0; step <= MORPHOLOGY_LOCATION_RADIUS_STEPS; step++) {
      const radius = morphologyLocationRadiusFromStep(step);
      expect(radius).toBeGreaterThanOrEqual(last);
      expect(Math.abs(morphologyLocationRadiusToStep(radius) - step)).toBeLessThanOrEqual(2);
      last = radius;
    }
  });
  it('clamps what is out of range or not a number', () => {
    expect(clampMorphologyLocationRadius(30)).toBe(2);
    expect(clampMorphologyLocationRadius(0)).toBe(0.25);
    expect(clampMorphologyLocationRadius(0.01)).toBe(0.25);
    expect(clampMorphologyLocationRadius(0.5)).toBe(0.5);
    expect(clampMorphologyLocationRadius('big')).toBe(2);
    expect(clampMorphologyLocationRadius(undefined)).toBe(2);
    expect(morphologyLocationRadiusToStep(30)).toBe(MORPHOLOGY_LOCATION_RADIUS_STEPS);
  });
  it('keeps the default look and shrinks the bulge and least radius below it', () => {
    expect(markerLimits(2)).toEqual({ bulge: BEAD_BULGE, minPx: 2 });
    expect(markerLimits(5)).toEqual({ bulge: BEAD_BULGE, minPx: 2 });
    expect(markerLimits(1).minPx).toBe(1.5);
    expect(markerLimits(1).bulge).toBeCloseTo(BEAD_BULGE / 2);
    expect(markerLimits(0.25)).toEqual({ bulge: BEAD_BULGE * 0.125, minPx: 1.5 });
  });
});
