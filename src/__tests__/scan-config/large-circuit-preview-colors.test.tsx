import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PopulationWithoutPositionsError } from '@/features/circuit-nodes/population-utils';
import { LargeCircuitPreview } from '@/features/scan-config/components/model-preview/large-circuit-preview/large-circuit-preview';

import type { ICircuit } from '@/api/entitycore/types/entities/circuit';
import type { usePopulationsPlacement } from '@/features/circuit-nodes/hooks/use-populations-placement';
import type { NodeGeometry, NodePopulation } from '@/features/circuit-nodes/types';
import type { CircuitCellsProps } from '@/features/circuit-viewer/morphologies/circuit-cells';
import type { NodeColors } from '@/features/scan-config/components/color-by/types';

const CORTEX: NodePopulation = { name: 'cortex', type: 'biophysical', file: 'nodes.h5' };
const VPM: NodePopulation = { name: 'vpm', type: 'virtual', file: 'inputs.h5' };

function placement(positions: number[]): NodeGeometry {
  return {
    count: positions.length / 3,
    positions: new Float32Array(positions),
    orientations: null,
    morphologies: null,
  };
}

/** The compact form the colour-by mapping hands the preview. */
function asNodeColors(byNode: string[]): NodeColors {
  const palette = [...new Set(byNode)];
  return {
    palette,
    columnByNode: Uint16Array.from(byNode, (color) => palette.indexOf(color)),
  };
}

// Hoisted so the module factories below, which run before the test body, can
// read them.
const fixtures = vi.hoisted(() => ({
  placement: { placed: [], failures: new Map(), settled: true, download: null } as Placement,
  noNames: new Set<string>() as ReadonlySet<string>,
  /** Every set of props the viewer has been rendered with, in order. */
  rendered: [] as CircuitCellsProps[],
}));

// `positionless` is left out where a test has none, as most do.
type Placement = Omit<ReturnType<typeof usePopulationsPlacement>, 'positionless' | 'retry'> &
  Partial<Pick<ReturnType<typeof usePopulationsPlacement>, 'positionless' | 'retry'>>;

// The real one is a `next/dynamic` import of a WebGL renderer. What the
// preview hands it is the thing under test.
// The status's client, which Try again asks for the pack's status again.
vi.mock('@tanstack/react-query', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-query')>();
  const client = new actual.QueryClient();
  return { ...actual, useQueryClient: () => client };
});

vi.mock('@/features/circuit-viewer/morphologies/load-circuit-cells', () => ({
  preloadCircuitCells: () => {},
}));

vi.mock('@/features/circuit-viewer/morphologies/lazy-circuit-cells', () => ({
  LazyCircuitCells: (props: CircuitCellsProps) => {
    fixtures.rendered.push(props);
    return null;
  },
}));

vi.mock('next/navigation', () => ({
  useParams: () => ({ virtualLabId: 'lab', projectId: 'project' }),
}));

vi.mock('@/features/circuit-nodes/hooks/use-circuit-config', () => ({
  useCircuitConfig: () => ({
    config: { circuitAssetId: 'asset', nodes: [CORTEX, VPM], edges: [], raw: {} },
    error: null,
  }),
}));

vi.mock('@/features/circuit-nodes/hooks/use-populations-placement', () => ({
  usePopulationsPlacement: () => ({ positionless: fixtures.noNames, ...fixtures.placement }),
}));

const circuit = { id: 'circuit-id', name: 'Circuit' } as ICircuit;

type TProps = {
  population: NodePopulation;
  hiddenPopulations?: string[];
  nodeColors?: NodeColors;
  recededColor?: string;
  onPopulationClick?: (name: string) => void;
  onPositionlessPopulationsChange?: (names: ReadonlySet<string>) => void;
  somaSizeScale?: number;
  populations?: NodePopulation[];
  spikes?: React.ComponentProps<typeof LargeCircuitPreview>['spikes'];
};

/** The element, so a rerender can vary one prop without restating the rest. */
function preview(props: TProps) {
  return (
    <LargeCircuitPreview
      circuit={circuit}
      populations={[CORTEX, VPM]}
      backgroundColor="#000000"
      signals={{} as never}
      {...props}
    />
  );
}

function draw(props: TProps) {
  return render(preview(props));
}

/** The props the viewer was last rendered with. */
function lastRender(): CircuitCellsProps {
  const props = fixtures.rendered.at(-1);
  if (!props) throw new Error('The viewer was never rendered');
  return props;
}

/**
 * The colour each soma ends up sampling, read back through the palette. `null`
 * means the viewer's own crowding ramp, `false` a soma the viewer does not
 * draw at all, and `undefined` a column the palette does not reach.
 */
function paints(
  props: CircuitCellsProps
): (CircuitCellsProps['cellColors']['palette'][number] | undefined)[] {
  const colors = props.cellColors;
  return [...colors.columnByCell].map((column) => colors.palette[column]);
}

describe('LargeCircuitPreview colours', () => {
  beforeEach(() => {
    fixtures.rendered = [];
    fixtures.placement = {
      placed: [
        { population: CORTEX, geometry: placement([0, 0, 0, 1, 1, 1]) },
        { population: VPM, geometry: placement([9, 9, 9]) },
      ],
      failures: new Map(),
      settled: true,
      download: null,
    };
  });

  it('paints the population on show by node and the rest receded', () => {
    draw({ population: CORTEX, nodeColors: asNodeColors(['#aaa', '#bbb']), recededColor: '#ccc' });

    const props = lastRender();
    expect(paints(props)).toEqual(['#aaa', '#bbb', '#ccc']);
    // Declared order, and positions follow it, so a soma keeps its index
    // whichever population is selected.
    expect(props.somas.positions).toEqual(new Float32Array([0, 0, 0, 1, 1, 1, 9, 9, 9]));
    expect(props.somas.populations).toEqual([
      { name: 'cortex', cells: 2 },
      { name: 'vpm', cells: 1 },
    ]);
    expect(props.data).toBeNull();
  });

  // Other somas are a new scene to the viewer, whose crowding it works out
  // again, so a selection change must not touch them.
  it('hands back the same somas when only the selection changes', () => {
    const { rerender } = draw({
      population: CORTEX,
      nodeColors: asNodeColors(['#aaa', '#bbb']),
      recededColor: '#ccc',
    });
    const first = lastRender();

    rerender(
      preview({ population: VPM, nodeColors: asNodeColors(['#ddd']), recededColor: '#ccc' })
    );
    const second = lastRender();

    expect(second.somas).toBe(first.somas);
    expect(paints(second)).toEqual(['#ccc', '#ccc', '#ddd']);
  });

  // A whole population shares one column, since the palette is a texture one
  // pixel wide per colour.
  it('gives one palette column to each distinct colour', () => {
    draw({ population: CORTEX, nodeColors: asNodeColors(['#aaa', '#aaa']), recededColor: '#ccc' });

    expect(lastRender().cellColors.palette).toEqual(['#aaa', '#ccc']);
  });

  // Colour-by is off, but another population is receded, so the scene still
  // needs a palette to hold the grey. The somas on show must not be flattened
  // to a single hue in the process, which giving them a colour would do.
  it('leaves the nodes colour-by has nothing for to the viewer', () => {
    draw({ population: CORTEX, recededColor: '#ccc' });

    expect(paints(lastRender())).toEqual([null, null, '#ccc']);
  });

  // Nothing to colour by, so the viewer keeps its own blue ramp, which is how a
  // single-population circuit has always looked.
  it('says nothing when there is one population and no colour-by', () => {
    fixtures.placement = {
      placed: [{ population: CORTEX, geometry: placement([0, 0, 0, 1, 1, 1]) }],
      failures: new Map(),
      settled: true,
      download: null,
    };
    draw({ population: CORTEX });

    expect(lastRender().cellColors.palette).toEqual([]);
  });
  // The regression test for the whole design: hiding is a repaint, not a new
  // scene. If the somas change identity here, the viewer takes them for others
  // and works out their crowding again.
  it('takes a population out of the scene without moving the somas that stay', () => {
    const props: TProps = {
      population: CORTEX,
      nodeColors: asNodeColors(['#aaa', '#bbb']),
      recededColor: '#ccc',
    };
    const { rerender } = draw(props);
    const first = lastRender();

    rerender(preview({ ...props, hiddenPopulations: ['vpm'] }));
    const second = lastRender();

    expect(second.somas).toBe(first.somas);
    // `false`, not a transparent colour: the viewer skips the soma outright,
    // and derives what is unpickable from the same entry.
    expect(paints(second)).toEqual(['#aaa', '#bbb', false]);
  });

  // Taking the selection out of the scene leaves nothing in it that is the
  // selection, which is what the receded colour says. The viewer's own ramp
  // would say the opposite: the rest of the circuit lighting up blue the moment
  // the user unticks the population being coloured.
  it('keeps the rest receded when the subject is the hidden one', () => {
    draw({
      population: CORTEX,
      hiddenPopulations: ['cortex'],
      nodeColors: asNodeColors(['#aaa', '#bbb']),
      recededColor: '#ccc',
    });

    expect(paints(lastRender())).toEqual([false, false, '#ccc']);
  });

  // An empty scene is a finished state. The gate on to the viewer must not read
  // it as one still loading, or the user watches a spinner for good.
  it('still hands the viewer a scene when every population is hidden', () => {
    draw({ population: CORTEX, hiddenPopulations: ['cortex', 'vpm'] });

    expect(paints(lastRender())).toEqual([false, false, false]);
  });

  // An input population carries no positions, and selecting one out of the
  // checklist should not take the circuit off the screen: it is context that
  // goes undrawn, as a failure of any other population already is. The error
  // panel unmounts the viewer, and with it the WebGL context and the camera.
  it('draws the rest of the circuit receded when the population on show has no positions', () => {
    fixtures.placement = {
      placed: [{ population: CORTEX, geometry: placement([0, 0, 0, 1, 1, 1]) }],
      failures: new Map([['vpm', new PopulationWithoutPositionsError('vpm')]]),
      positionless: new Set(['vpm']),
      settled: true,
      download: null,
    };
    const onPositionlessPopulationsChange = vi.fn();
    const { container } = draw({
      population: VPM,
      recededColor: '#ccc',
      onPopulationClick: vi.fn(),
      onPositionlessPopulationsChange,
    });

    expect(lastRender().somas.positions).toEqual(new Float32Array([0, 0, 0, 1, 1, 1]));
    // The chrome says why the selection is missing, and the rest receding
    // keeps it from passing for the selection.
    expect(paints(lastRender())).toEqual(['#ccc', '#ccc']);
    expect(onPositionlessPopulationsChange).toHaveBeenLastCalledWith(new Set(['vpm']));
    // And a click is still the way back to a population that can be drawn.
    expect(lastRender().onCellClick).toBeDefined();
    expect(container.textContent).not.toContain('Unable to load');
  });

  it('keeps the rest in its own colours when the population on show fails for another reason', () => {
    fixtures.placement = {
      placed: [{ population: CORTEX, geometry: placement([0, 0, 0, 1, 1, 1]) }],
      failures: new Map([['vpm', new Error('inputs.h5 could not be opened')]]),
      settled: true,
      download: null,
    };
    const onPositionlessPopulationsChange = vi.fn();
    draw({
      population: VPM,
      recededColor: '#ccc',
      onPopulationClick: vi.fn(),
      onPositionlessPopulationsChange,
    });

    // Nothing would say why the circuit went grey.
    expect(lastRender().cellColors?.palette).toEqual([]);
    expect(onPositionlessPopulationsChange).toHaveBeenLastCalledWith(new Set());
  });

  // Spike replay places the population it replays and nothing else, so a
  // spike's node id is the index of the soma it lights, an input's included.
  it('lights an input population placed alone by node id', () => {
    fixtures.placement = {
      placed: [{ population: VPM, geometry: placement([0, 0, 0, 1, 1, 1]) }],
      failures: new Map(),
      settled: true,
      download: null,
    };
    const data = {
      cellIndices: new Uint32Array([1]),
      times: new Float32Array([2]),
      timeMinInMs: 0,
      timeMaxInMs: 10,
    };
    draw({ population: VPM, populations: [VPM], spikes: { data } });

    expect(lastRender().somas.positions).toEqual(new Float32Array([0, 0, 0, 1, 1, 1]));
    expect(lastRender().spikes?.data).toBe(data);
  });

  it('covers the canvas only once no population at all could be placed', () => {
    fixtures.placement = {
      placed: [],
      failures: new Map([['cortex', new Error('nodes.h5 could not be opened')]]),
      settled: true,
      download: null,
    };
    const { container } = draw({ population: CORTEX });

    expect(container.textContent).toContain('nodes.h5 could not be opened');
  });

  it('says there is nothing to draw, not an error, when no population has positions', () => {
    fixtures.placement = {
      placed: [],
      failures: new Map([
        ['cortex', new PopulationWithoutPositionsError('cortex')],
        ['vpm', new PopulationWithoutPositionsError('vpm')],
      ]),
      positionless: new Set(['cortex', 'vpm']),
      settled: true,
      download: null,
    };
    const { container, getByTestId } = draw({ population: CORTEX });

    expect(getByTestId('circuit-viz-no-positions')).toHaveTextContent('No positions to draw');
    expect(container.textContent).not.toContain('Unable to load');
    expect(fixtures.rendered).toHaveLength(0);
  });

  // "Try again" reads the failed file again, so the reason beside it is that file's, not the
  // positions another population lacks, whichever failed first.
  it('gives the reason of the population that failed to load, beside "Try again"', () => {
    fixtures.placement = {
      placed: [],
      failures: new Map([
        ['vpm', new PopulationWithoutPositionsError('vpm')],
        ['cortex', new Error('nodes.h5 could not be opened')],
      ]),
      positionless: new Set(['vpm']),
      settled: true,
      download: null,
      retry: vi.fn(),
    };
    const { container } = draw({ population: CORTEX });

    expect(container.textContent).toContain('nodes.h5 could not be opened');
    expect(container.textContent).not.toContain(new PopulationWithoutPositionsError('vpm').message);
  });

  // With nothing left on screen that a click could select, there is no click to
  // listen for.
  it('withdraws the click handler once the only other population is hidden', () => {
    const props: TProps = { population: CORTEX, onPopulationClick: vi.fn() };
    const { rerender } = draw(props);
    expect(lastRender().onCellClick).toBeDefined();

    rerender(preview({ ...props, hiddenPopulations: ['vpm'] }));
    expect(lastRender().onCellClick).toBeUndefined();
  });

  it('scales the species soma radius without handing the viewer a new scene', () => {
    const { rerender } = draw({ population: CORTEX });
    const first = lastRender();
    // No species on the fixture, so the base is the fallback radius.
    expect(first.somaRadius).toBe(10);

    rerender(preview({ population: CORTEX, somaSizeScale: 0.5 }));
    const second = lastRender();

    expect(second.somaRadius).toBe(5);
    expect(second.somas).toBe(first.somas);
  });
});
