import { describe, expect, it } from 'vitest';

import {
  coupledCoordinateCount,
  coupledSize,
  gridSize,
  hasScanType,
  scanDimensions,
  scanTypeOf,
} from '@/features/scan-config/components/scan-mode/scan-dimensions';
import { ScanType } from '@/features/scan-config/types';

import { scanConfig as config, SCAN_SCHEMA } from './scan-type-fixtures';

import type { ConfigSchema } from '@/features/scan-config/types';

describe('scanDimensions', () => {
  it('finds every list a field takes in place of one value, nested lists of holders included', () => {
    expect(
      scanDimensions(config(), SCAN_SCHEMA).map(({ path, owner, label, values }) => ({
        path,
        owner,
        label,
        values,
      }))
    ).toEqual([
      {
        path: ['initialize', 'simulation_length'],
        owner: 'Initialize',
        label: 'Duration',
        values: [100, 200, 300],
      },
      {
        path: ['stimuli', 'Stimulus 1', 'amplitude'],
        owner: 'Stimulus 1',
        label: 'Amplitude',
        values: [0.1, 0.2],
      },
      {
        path: ['stimuli', 'clamp', 'voltage_levels', 0, 'voltage'],
        owner: 'clamp',
        label: 'Voltage levels · 1 · voltage',
        values: [-70, -60],
      },
    ]);
  });

  it('counts a list of one value, as obi-one does', () => {
    const one = config({ initialize: { simulation_length: [100] } });
    expect(scanDimensions(one, SCAN_SCHEMA)[0]?.values).toEqual([100]);
  });

  it('skips single values and the scan type itself', () => {
    const plain = config({
      scan_type: ScanType.Coupled,
      initialize: { simulation_length: 100 },
      stimuli: {},
    });
    expect(scanDimensions(plain, SCAN_SCHEMA)).toEqual([]);
  });
});

describe('sizes', () => {
  const dimensions = scanDimensions(config(), SCAN_SCHEMA);

  it('multiplies the lengths for a grid, and takes the longest for a coupled scan', () => {
    expect(gridSize(dimensions)).toBe(12);
    expect(coupledSize(dimensions)).toBe(3);
    expect(gridSize([])).toBe(1);
    expect(coupledSize([])).toBe(0);
  });
});

describe('the scan type', () => {
  it('reads unset, null and grid as grid', () => {
    expect(scanTypeOf({})).toBe(ScanType.Grid);
    expect(scanTypeOf({ scan_type: null })).toBe(ScanType.Grid);
    expect(scanTypeOf({ scan_type: 'grid' })).toBe(ScanType.Grid);
    expect(scanTypeOf({ scan_type: 'coupled' })).toBe(ScanType.Coupled);
  });

  it('is known to a schema that has it', () => {
    expect(hasScanType(SCAN_SCHEMA)).toBe(true);
    expect(hasScanType({ properties: {} } as unknown as ConfigSchema)).toBe(false);
  });

  it('gives the number of configurations of a coupled config only', () => {
    expect(coupledCoordinateCount(config(), SCAN_SCHEMA)).toBeUndefined();
    expect(coupledCoordinateCount(config({ scan_type: 'coupled' }), SCAN_SCHEMA)).toBe(3);
    const nothingScanned = config({ scan_type: 'coupled', initialize: {}, stimuli: {} });
    expect(coupledCoordinateCount(nothingScanned, SCAN_SCHEMA)).toBe(1);
  });
});
