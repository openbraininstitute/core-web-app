import { describe, expect, it } from 'vitest';

import {
  nearestSimulation,
  scanValueId,
  sweptParameters,
} from '@/features/scan-config/components/scan-coordinates';

import type { ISimulation } from '@/api/entitycore/types/entities/simulation';

const simulation = (id: string, scan_parameters?: Record<string, unknown>) =>
  ({ id, scan_parameters }) as ISimulation;

describe('sweptParameters', () => {
  const values = (...simulations: ISimulation[]) =>
    sweptParameters(simulations).map(({ key, values }) => [key, values.map(({ value }) => value)]);

  it('leaves out the parameters that never change', () => {
    expect(
      values(simulation('a', { amp: 1, seed: 7 }), simulation('b', { amp: 2, seed: 7 }))
    ).toEqual([['amp', [1, 2]]]);
  });

  it('orders numbers by size and text with 2 before 10', () => {
    expect(
      values(
        simulation('a', { amp: 10, set: 'run 10' }),
        simulation('b', { amp: 9, set: 'run 2' }),
        simulation('c', { amp: -1, set: 'run 2' })
      )
    ).toEqual([
      ['amp', [-1, 9, 10]],
      ['set', ['run 2', 'run 10']],
    ]);
  });

  it('treats equal objects as one value', () => {
    expect(
      values(
        simulation('a', { ids: { elements: [1] } }),
        simulation('b', { ids: { elements: [1] } })
      )
    ).toEqual([]);
  });

  it('has none for simulations without scan parameters', () => {
    expect(values(simulation('a'), simulation('b'))).toEqual([]);
  });
});

describe('nearestSimulation', () => {
  const from = simulation('from', { amp: 1, freq: 10, seed: 1 });
  const at = (amp: number) => ({ amp: scanValueId(amp) });

  it('changes the asked value and keeps the most of the others', () => {
    const near = simulation('near', { amp: 2, freq: 10, seed: 1 });
    const far = simulation('far', { amp: 2, freq: 99, seed: 1 });

    expect(nearestSimulation([from, far, near], from, at(2))).toBe(near);
  });

  it('takes the closest one of a sparse scan', () => {
    const only = simulation('only', { amp: 2, freq: 99, seed: 9 });

    expect(nearestSimulation([from, only], from, at(2))).toBe(only);
  });

  it('is null when no simulation has the asked value', () => {
    expect(nearestSimulation([from, simulation('bare')], from, at(3))).toBeNull();
  });
});
