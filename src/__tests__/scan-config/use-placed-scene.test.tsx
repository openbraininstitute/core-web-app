import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { usePlacedScene } from '@/features/scan-config/components/model-preview/use-placed-scene';

import type { ICircuit } from '@/api/entitycore/types/entities/circuit';
import type { usePopulationsPlacement } from '@/features/circuit-nodes/hooks/use-populations-placement';
import type { NodeGeometry, NodePopulation } from '@/features/circuit-nodes/types';

const CORTEX: NodePopulation = { name: 'cortex', type: 'biophysical', file: 'nodes.h5' };
const VPM: NodePopulation = { name: 'vpm', type: 'virtual', file: 'inputs.h5' };
const NOWHERE = [Number.NaN, Number.NaN, Number.NaN];

const h = vi.hoisted(() => ({
  asked: vi.fn(),
  placement: {} as Omit<ReturnType<typeof usePopulationsPlacement>, 'retry'>,
}));

vi.mock('@/features/circuit-nodes/hooks/use-circuit-config', () => ({
  useCircuitConfig: () => ({ config: { circuitAssetId: 'asset' }, error: null }),
}));

vi.mock('@/features/circuit-nodes/hooks/use-populations-placement', () => ({
  usePopulationsPlacement: (args: unknown) => {
    h.asked(args);
    return h.placement;
  },
}));

function geometry(positions: number[], missing = 0): NodeGeometry {
  return {
    count: positions.length / 3,
    positions: Float32Array.from(positions),
    orientations: null,
    morphologies: null,
    missing,
  };
}

function place(cortex: NodeGeometry, vpm: NodeGeometry) {
  h.placement = {
    placed: [
      { population: CORTEX, geometry: cortex },
      { population: VPM, geometry: vpm },
    ],
    failures: new Map(),
    positionless: new Set(),
    settled: !cortex.missing && !vpm.missing,
    download: null,
  };
}

const render = (withMorphologies = false) =>
  renderHook(() =>
    usePlacedScene({
      circuit: { id: 'circuit-id' } as ICircuit,
      population: CORTEX,
      populations: [CORTEX, VPM],
      withMorphologies,
    })
  );

describe('usePlacedScene', () => {
  beforeEach(() => h.asked.mockClear());

  it('has the somas come in steps, and the cells with their morphologies at once', () => {
    place(geometry([0, 0, 0]), geometry([9, 9, 9]));
    render();
    expect(h.asked).toHaveBeenLastCalledWith(expect.objectContaining({ inSteps: true }));
    render(true);
    expect(h.asked).toHaveBeenLastCalledWith(expect.objectContaining({ inSteps: false }));
  });

  it('counts the somas still to come, over every population', () => {
    place(geometry([0, 0, 0, ...NOWHERE], 1), geometry([...NOWHERE, ...NOWHERE, 9, 9, 9], 2));
    const { result } = render();
    expect(result.current.somas.missing).toBe(3);
    expect(result.current.somas.populations).toEqual([
      { name: 'cortex', cells: 2 },
      { name: 'vpm', cells: 3 },
    ]);
    expect(result.current.somas.positions).toHaveLength(15);
  });

  it('has an anchor once the population on show is whole, whatever the others lack', () => {
    place(geometry([0, 0, 0, ...NOWHERE], 1), geometry([...NOWHERE, 9, 9, 9], 1));
    const { result, rerender } = render();
    expect(result.current.anchor).toBeNull();
    place(geometry([0, 0, 0, 10, 20, 30]), geometry([...NOWHERE, 9, 9, 9], 1));
    rerender();
    expect(result.current.anchor).toEqual([5, 10, 15]);
  });
});
