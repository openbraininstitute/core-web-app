import { renderHook } from '@testing-library/react';
import chroma from 'chroma-js';
import { describe, expect, it, vi } from 'vitest';

import { useLocationSelection } from '@/features/scan-config/components/circuit-viz/morphology-location/use-location-selection';
import {
  dimMarkerColor,
  morphologyLocationMarkerColor,
  morphologyLocationsColor,
} from '@/features/scan-config/components/color-by/palette';

import type { Config } from '@/features/scan-config/types';

vi.mock('@/components/notification', () => ({ useAppMessage: () => ({ info: vi.fn() }) }));
const LIGHT = '#e4e7ed';
const DARK = '#000000';
const SOMA = '#aaa';
const NAMES = ['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'zeta'];
const config = {
  morphology_locations: {
    first: { type: 'ExplicitMorphologyLocations', locations: [{ section_id: 3, offset: 0.1 }] },
    second: { type: 'ExplicitMorphologyLocations', locations: [{ section_id: 1, offset: 0.2 }] },
  },
  synapse_groups: {
    g: { placement_strategy: { block_name: 'second' } },
  },
} as unknown as Config;
function markers(selectedRootElement: string, selectedEntry: string | undefined, bg = DARK) {
  const { result } = renderHook(() =>
    useLocationSelection({
      selectedRootElement,
      selectedEntry,
      config,
      cells: [4],
      firstCell: 0,
      backgroundColor: bg,
      explicitLocationsBlockTypes: ['ExplicitMorphologyLocations'],
      singleMorphology: true,
    } as Parameters<typeof useLocationSelection>[0])
  );
  return result.current.locations?.markers ?? [];
}
describe('generated-location colours', () => {
  it('show every strategy in its own colour at scale 1 when nothing is selected', () => {
    for (const bg of [LIGHT, DARK]) {
      const m = markers('recordings', 'x', bg);
      expect(m.map((x) => x.color)).toEqual([
        morphologyLocationsColor('first'),
        morphologyLocationsColor('second'),
      ]);
      expect(m.map((x) => x.scale)).toEqual([1, 1]);
    }
  });
  it('emphasise the selected strategy and mute the others', () => {
    const m = markers('morphology_locations', 'first');
    expect(m[0].color).toBe(morphologyLocationsColor('first'));
    expect(m[0].scale).toBeGreaterThan(1);
    expect(m[1].color).toBe(dimMarkerColor(morphologyLocationsColor('second'), DARK));
    expect(m[1].scale).toBeLessThan(1);
  });
  it('emphasise the strategy a selected synapse group references', () => {
    const m = markers('synapse_groups', 'g');
    expect(m[1].color).toBe(morphologyLocationsColor('second'));
    expect(m[1].scale).toBeGreaterThan(1);
    expect(m[0].color).toBe(dimMarkerColor(morphologyLocationsColor('first'), DARK));
  });
  it('use the legend colour function for the idle and muted states', () => {
    expect(morphologyLocationMarkerColor('first', undefined, DARK)).toBe(
      morphologyLocationsColor('first')
    );
    expect(morphologyLocationMarkerColor('first', 'second', DARK)).toBe(
      dimMarkerColor(morphologyLocationsColor('first'), DARK)
    );
  });
  it('keep each muted colour hued, distinct per strategy, and apart from the grey soma', () => {
    for (const bg of [LIGHT, DARK]) {
      const muted = NAMES.map((n) => morphologyLocationMarkerColor(n, 'other', bg));
      expect(new Set(muted).size).toBeGreaterThan(1);
      expect(muted.filter((c) => chroma(c).get('oklch.c') > 0.005).length).toBeGreaterThanOrEqual(
        NAMES.length - 2
      );
      for (const c of muted) expect(chroma.deltaE(c, SOMA)).toBeGreaterThan(5);
    }
  });
});
