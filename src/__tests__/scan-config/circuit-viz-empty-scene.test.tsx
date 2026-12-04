import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CircuitVisualization } from '@/features/scan-config/components/circuit-viz/circuit-viz';
import { QUIET_MS } from '@/features/scan-config/components/shared/visualization-loading-indicator';

import type { ICircuit } from '@/api/entitycore/types/entities/circuit';
import type { CircuitCellsProps } from '@/features/circuit-viewer/morphologies/circuit-cells';
import type { TreeSource } from '@/features/circuit-viewer/morphologies/use-tree-morphologies';
import type { SmallCircuitSource } from '@/features/scan-config/components/circuit-viz/sources';

/** The label the loading indicator announces itself by with nothing to count. */
const LOADING = 'Loading visualization…';

const fixtures = vi.hoisted(() => ({
  source: {} as SmallCircuitSource,
  /** The props of each time the viewer was drawn. */
  mounted: [] as CircuitCellsProps[],
  /** Whether the form is taking morphology locations from the 3D view. */
  pickMode: null as string | null,
  morphologies: { data: null, loaded: 0, total: 0, failed: 0, retry: () => {} },
}));

// A WebGL surface.
vi.mock('@/features/circuit-viewer/morphologies/lazy-circuit-cells', () => ({
  LazyCircuitCells: (props: CircuitCellsProps) => {
    fixtures.mounted.push(props);
    return null;
  },
}));

vi.mock('@/features/scan-config/components/circuit-viz/sources', () => ({
  circuitDrawsSynapses: () => false,
  useSmallCircuitSource: () => fixtures.source,
}));

vi.mock('@/features/circuit-viewer/morphologies/use-tree-morphologies', () => ({
  useTreeMorphologies: () => fixtures.morphologies,
}));

vi.mock('@/features/scan-config/components/hooks/use-morphology-location-previews', () => ({
  useMorphologyLocationPreviews: () => ({
    entries: [],
    locations: [],
    errors: new Map(),
    pending: new Set(),
  }),
}));
// Reads the form and raises antd messages; none of that is what these turn on.
vi.mock(
  '@/features/scan-config/components/circuit-viz/morphology-location/use-location-selection',
  () => ({
    useLocationSelection: () => ({
      locations: undefined,
      hover: null,
      labels: [],
      pickMode: fixtures.pickMode,
    }),
  })
);

/** Two cells, one of each population. */
const TREE: TreeSource = {
  somas: {
    positions: new Float32Array(6),
    populations: [
      { name: 'default', cells: 1 },
      { name: 'other', cells: 1 },
    ],
  },
  orientations: null,
  requests: [null, null],
};

/** A source in one of the states the view has to tell apart. */
function source(overrides: Partial<SmallCircuitSource>): SmallCircuitSource {
  return {
    tree: null,
    cellColors: { palette: [], columnByCell: new Uint16Array(0) },
    hidden: [],
    locationCells: [],
    locationFirstCell: 0,
    locationNodeCount: 0,
    error: null,
    anchor: null,
    ...overrides,
  };
}

function draw(
  state: Partial<SmallCircuitSource>,
  {
    pickMode = null,
    onPopulationClick,
    morphologies = {},
  }: {
    pickMode?: string | null;
    onPopulationClick?: (name: string) => void;
    morphologies?: Partial<typeof fixtures.morphologies>;
  } = {}
) {
  fixtures.source = source(state);
  fixtures.mounted = [];
  fixtures.pickMode = pickMode;
  fixtures.morphologies = {
    data: null,
    loaded: 0,
    total: 0,
    failed: 0,
    retry: vi.fn(),
    ...morphologies,
  };
  render(
    <CircuitVisualization
      circuit={{ id: 'circuit-id', scale: 'microcircuit' } as ICircuit}
      population={{ name: 'default', type: 'biophysical', file: 'nodes.h5' }}
      populations={[]}
      showAxons={false}
      backgroundColor="#000000"
      signals={{} as never}
      onPopulationClick={onPopulationClick}
    />
  );
}

/** Past the quiet period the indicator holds itself back for. */
function waitOutTheQuietPeriod() {
  act(() => vi.advanceTimersByTime(QUIET_MS + 1));
}

describe('CircuitVisualization on an empty scene', () => {
  // Driven rather than waited out: on a slow runner an indicator that should not be there can outlast whatever
  // timeout the assertion carries.
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  // Every population hidden: the user emptied the scene on purpose, and nothing is left to read.
  it('reads a finished, empty scene as finished', () => {
    draw({ tree: TREE, hidden: ['default', 'other'] });
    waitOutTheQuietPeriod();

    expect(screen.queryByRole('status')).toBeNull();
  });

  it('still covers a scene that has not arrived yet', () => {
    draw({ tree: null });
    waitOutTheQuietPeriod();

    expect(screen.getByLabelText(LOADING)).toBeInTheDocument();
  });

  it('draws the cells at once, and covers them while their morphologies are on their way', () => {
    draw({ tree: TREE }, { morphologies: { loaded: 0, total: 1 } });
    waitOutTheQuietPeriod();

    expect(fixtures.mounted.at(-1)).toMatchObject({
      somas: TREE.somas,
      somaRadius: 8,
      follow: true,
      crowding: false,
    });
    expect(screen.getByLabelText('Drawing morphologies… 0 of 1')).toBeInTheDocument();
  });

  it('says the morphologies could not be read where none could, and reads them again', () => {
    draw({ tree: TREE }, { morphologies: { loaded: 2, total: 2, failed: 2 } });
    expect(screen.getByRole('alert')).toHaveTextContent('The morphologies could not be read.');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(fixtures.morphologies.retry).toHaveBeenCalledTimes(1);
  });

  it('offers no try again for what the source failed at, which it would not read again', () => {
    draw({ error: new Error('nodes.h5 could not be opened') });
    expect(screen.getByRole('alert')).toHaveTextContent('nodes.h5 could not be opened');
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });

  it('reads again the node files it could not read, where none could be', () => {
    const retry = vi.fn();
    draw({ error: new Error('The download stopped'), unplaced: ['cortex'], retry });
    expect(screen.getByRole('alert')).toHaveTextContent('The download stopped');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalledTimes(1);
    expect(fixtures.morphologies.retry).not.toHaveBeenCalled();
  });

  it('says which population a scene is drawn without, and reads it again', () => {
    const retry = vi.fn();
    draw({ tree: TREE, unplaced: ['inputs'], retry });
    expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t load inputs');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('counts the populations a scene is drawn without, past one', () => {
    draw({ tree: TREE, unplaced: ['inputs', 'cortex'], retry: vi.fn() });
    expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t load 2 populations');
  });

  it('says there is nothing to draw, not an error, where no population has positions', () => {
    draw({ noPositions: true });
    waitOutTheQuietPeriod();

    expect(screen.getByTestId('circuit-viz-no-positions')).toHaveTextContent(
      'No positions to draw'
    );
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByLabelText(LOADING)).toBeNull();
  });

  it('shows no stray count beside an error with nothing to read again', () => {
    draw({ error: new Error('The config could not be read'), unplaced: [], retry: vi.fn() });
    expect(screen.getByRole('alert').textContent).toBe(
      "Couldn't load the visualizationThe config could not be read"
    );
  });

  it('says nothing where some could be read', () => {
    draw({ tree: TREE }, { morphologies: { loaded: 2, total: 2, failed: 1 } });
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('CircuitVisualization clicks', () => {
  it('puts the population of the cell clicked on show', () => {
    const onPopulationClick = vi.fn();
    draw({ tree: TREE }, { onPopulationClick });
    const onCellClick = fixtures.mounted.at(-1)?.onCellClick;
    act(() => onCellClick?.(0));
    expect(onPopulationClick).not.toHaveBeenCalled();
    act(() => onCellClick?.(1));
    expect(onPopulationClick).toHaveBeenCalledExactlyOnceWith('other');
  });

  // One tap is both the cell click and the location pick. Left wired, a tap meant for a neurite would also put
  // another population on show, recolouring the scene and swapping the nodes table under the user.
  it('takes the population click off the tap while a morphology location is being placed', () => {
    draw({ tree: TREE }, { onPopulationClick: vi.fn() });
    expect(fixtures.mounted.at(-1)?.onCellClick).toBeDefined();

    draw({ tree: TREE }, { onPopulationClick: vi.fn(), pickMode: 'edit' });
    expect(fixtures.mounted.at(-1)?.onCellClick).toBeUndefined();
  });
});
