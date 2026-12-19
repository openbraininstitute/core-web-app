import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SectionType } from '@/features/circuit-viewer/section-type';
import { useLocationSelection } from '@/features/scan-config/components/circuit-viz/morphology-location/use-location-selection';
import {
  morphologyLocationMarkerColor,
  morphologyLocationsColor,
  morphologyLocationsNeuronColor,
} from '@/features/scan-config/components/color-by/palette';
import {
  type MorphologyLocationSize,
  MorphologyLocationSizeDict,
} from '@/features/scan-config/components/color-by/types';
import {
  MorphologyLocationPickModeDict,
  readEntry,
  readLocations,
} from '@/features/scan-config/components/model-preview/morphology-locations-block';

import type { LocationHit } from '@/features/circuit-viewer/morphologies/pointer';
import type { SectionSpot } from '@/features/circuit-viewer/morphologies/types';
import type { Config } from '@/features/scan-config/types';

const infos: string[] = [];
vi.mock('@/components/notification', () => ({
  useAppMessage: () => ({
    info: (text: string) => infos.push(text),
  }),
}));

/** Two explicit blocks, one row each. */
const TWO_BLOCKS = {
  first: { type: 'ExplicitMorphologyLocations', locations: [{ section_id: 3, offset: 0.1 }] },
  second: { type: 'ExplicitMorphologyLocations', locations: [{ section_id: 1, offset: 0.2 }] },
};

/** A workflow that supports morphology locations, with none created yet. */
const EMPTY: Config = { morphology_locations: {} } as unknown as Config;

/** Elsewhere in the form, so a pick creates a block rather than extending one. */
const elsewhere = { selectedRootElement: 'recordings', selectedEntry: 'some recording' };

function configWith(locations: { section_id: number; offset: number }[]): Config {
  return {
    morphology_locations: {
      block: { type: 'ExplicitMorphologyLocations', locations },
    },
  };
}

const BACKGROUND = '#000000';
const CELLS = [4];

type TOptions = Parameters<typeof useLocationSelection>[0];

/** Editing `block` of `configWith(...)`, unless the test says otherwise. */
function render(overrides: Partial<TOptions>) {
  return renderHook(() =>
    useLocationSelection({
      selectedRootElement: 'morphology_locations',
      selectedEntry: 'block',
      cells: CELLS,
      firstCell: 0,
      backgroundColor: BACKGROUND,
      // A single neuron or a synaptome, which is where explicit locations are taken.
      explicitLocationsBlockTypes: ['ExplicitMorphologyLocations'],
      singleMorphology: true,
      ...overrides,
    })
  );
}

/** A point of a basal dendrite, which is the one type locations may sit on. */
function spot(overrides: Partial<SectionSpot> = {}): LocationHit {
  return {
    spot: {
      cell: 4,
      sonataId: 3,
      type: SectionType.BasalDendrite,
      offset: 0.123456,
      screen: { x: 0.5, y: 0.5 },
      ...overrides,
    },
  };
}

/** The marker of `index`, as the view tells of it. */
const marker = (index: number): LocationHit => ({
  marker: index,
  type: SectionType.BasalDendrite,
  screen: { x: 0.25, y: 0.75 },
  visible: true,
});

describe('the location markers', () => {
  it('mark every stored location on each cell given, by its section’s SONATA number', () => {
    const { result } = render({
      config: configWith([{ section_id: 3, offset: 0.5 }]),
      cells: [4, 9],
    });

    expect(result.current.locations?.markers).toEqual([
      expect.objectContaining({ cell: 4, sonataId: 3, offset: 0.5 }),
      expect.objectContaining({ cell: 9, sonataId: 3, offset: 0.5 }),
    ]);
    expect(result.current.locations?.scale).toBe(1.6);
  });
  it('are drawn at the scale of the size, Medium unless told', () => {
    const scaleOf = (markerSize?: MorphologyLocationSize) =>
      render({ config: configWith([{ section_id: 3, offset: 0.5 }]), markerSize }).result.current
        .locations?.scale;
    expect(scaleOf()).toBe(1.6);
    expect(scaleOf(MorphologyLocationSizeDict.Small)).toBe(1);
    expect(scaleOf(MorphologyLocationSizeDict.Medium)).toBe(1.6);
    expect(scaleOf(MorphologyLocationSizeDict.Large)).toBe(2.4);
    expect(scaleOf('huge' as MorphologyLocationSize)).toBe(1.6);
  });
  it('keep the open block bright and mute the others', () => {
    const { result } = render({
      config: { morphology_locations: TWO_BLOCKS } as unknown as Config,
      selectedEntry: 'first',
    });
    const colors = (result.current.locations?.markers ?? []).map((m) => m.color);

    expect(colors).toEqual([
      morphologyLocationsColor('first'),
      morphologyLocationMarkerColor('second', 'first', BACKGROUND),
    ]);
  });

  it('are none on a population with no morphology, and none drawn read-only', () => {
    const config = configWith([{ section_id: 3, offset: 0.5 }]);
    const editing = render({ config, cells: [], onConfigChange: vi.fn() });
    expect(editing.result.current.locations?.markers).toEqual([]);
    expect(render({ config, cells: [] }).result.current.locations).toBeUndefined();
  });
});

describe('a location picked', () => {
  it('is added to the open block, its offset to four places', () => {
    const config = configWith([{ section_id: 3, offset: 0.5 }]);
    let next: Config | undefined;
    const { result } = render({
      config,
      onConfigChange: (updater) => {
        next = updater(config);
      },
    });

    act(() => result.current.locations?.onPick?.(spot()));

    expect(readLocations(readEntry(next, 'block'))).toEqual([
      { section_id: 3, offset: 0.5 },
      { section_id: 3, offset: 0.1235 },
    ]);
  });

  it('removes only the row whose marker was clicked when two hold the same values', () => {
    const config = configWith([
      { section_id: 3, offset: 0.5 },
      { section_id: 3, offset: 0.5 },
    ]);
    let next: Config | undefined;
    const { result } = render({
      config,
      onConfigChange: (updater) => {
        next = updater(config);
      },
    });

    act(() => result.current.locations?.onPick?.(marker(1)));

    expect(readLocations(readEntry(next, 'block'))).toHaveLength(1);
  });

  it('explains the backend minimum instead of silently doing nothing', () => {
    infos.length = 0;
    const onConfigChange = vi.fn();
    const { result } = render({
      config: configWith([{ section_id: 3, offset: 0.5 }]),
      onConfigChange,
    });

    act(() => result.current.locations?.onPick?.(marker(0)));

    expect(onConfigChange).not.toHaveBeenCalled();
    expect(infos.join(' ')).toMatch(/at least one location/i);
  });

  // The view picks on whatever cell the tap landed near, and a circuit scene holds every population's cells.
  it.each([
    ['a cell the block has nothing to do with', { cell: 7 }, /biophysical population/i],
    ['a section with no SONATA number', { sonataId: null }, /section ids/i],
    ['an axon', { type: SectionType.Axon }, /Axon is not supported yet/],
    ['the soma', { type: SectionType.Soma, sonataId: 0 }, /Soma is not supported yet/],
  ] as const)('is refused, and said why, on %s', (_, overrides, why) => {
    infos.length = 0;
    const onConfigChange = vi.fn();
    const { result } = render({
      config: configWith([{ section_id: 3, offset: 0.5 }]),
      onConfigChange,
    });

    act(() => result.current.locations?.onPick?.(spot(overrides)));

    expect(onConfigChange).not.toHaveBeenCalled();
    expect(infos.join(' ')).toMatch(why);
  });

  it('shows a hand over the sections a location may sit on', () => {
    const { result } = render({ config: configWith([{ section_id: 3, offset: 0.5 }]) });
    const pickable = result.current.locations?.pickable;
    const of = (type: SectionType) => pickable?.((spot({ type }) as { spot: SectionSpot }).spot);
    expect(
      [SectionType.BasalDendrite, SectionType.ApicalDendrite, SectionType.Dendrite].map(of)
    ).toEqual([true, true, true]);
    expect([SectionType.Axon, SectionType.Soma].map(of)).toEqual([false, false]);
  });
});

describe('the hidden explicit locations', () => {
  it('are not drawn, while the other blocks keep theirs', () => {
    const { result } = render({
      config: { morphology_locations: TWO_BLOCKS } as unknown as Config,
      hiddenEntries: new Set(['first']),
    });
    expect(result.current.locations?.markers).toEqual([
      expect.objectContaining({ sonataId: 1, offset: 0.2 }),
    ]);
  });

  it('leave the picks of the shown markers on their own rows', () => {
    const onConfigChange = vi.fn();
    const config = {
      morphology_locations: {
        first: { type: 'ExplicitMorphologyLocations', locations: [{ section_id: 3, offset: 0.1 }] },
        block: {
          type: 'ExplicitMorphologyLocations',
          locations: [
            { section_id: 5, offset: 0.3 },
            { section_id: 6, offset: 0.4 },
          ],
        },
      },
    } as unknown as Config;
    const { result } = render({
      config,
      hiddenEntries: new Set(['first']),
      onConfigChange,
    });
    act(() => result.current.locations?.onPick?.(marker(1)));
    const update = onConfigChange.mock.calls[0][0] as (previous: Config) => Config;
    expect(
      (update(config) as unknown as { morphology_locations: { block: { locations: unknown[] } } })
        .morphology_locations.block.locations
    ).toEqual([{ section_id: 5, offset: 0.3 }]);
  });
});

describe('the generated locations', () => {
  const SAMPLED = {
    morphology_locations: { sampled: { type: 'RandomMorphologyLocations' } },
  } as unknown as Config;
  const GENERATED = [{ section_id: 3, offset: 0.4, entry: 'sampled', index: 0, generated: true }];

  it('are drawn beside the stored ones', () => {
    const { result } = render({ config: SAMPLED, generatedLocations: GENERATED });

    expect(result.current.locations?.markers).toEqual([
      expect.objectContaining({ cell: 4, sonataId: 3, offset: 0.4 }),
    ]);
  });

  it('refuse to be edited, since they move with their block', () => {
    infos.length = 0;
    const onConfigChange = vi.fn();
    const onCreateEntry = vi.fn();
    const { result } = render({
      config: SAMPLED,
      selectedEntry: 'sampled',
      generatedLocations: GENERATED,
      onConfigChange,
      onCreateEntry,
    });

    act(() => result.current.locations?.onPick?.(marker(0)));

    expect(onConfigChange).not.toHaveBeenCalled();
    expect(onCreateEntry).not.toHaveBeenCalled();
    expect(infos.join(' ')).toMatch(/change its parameters/i);
  });
});

describe('the locations on a model that takes no explicit locations', () => {
  it('pick nothing, wherever the form is', () => {
    const onCreateEntry = vi.fn();
    const { result } = render({
      ...elsewhere,
      config: EMPTY,
      onCreateEntry,
      explicitLocationsBlockTypes: [],
    });

    expect(result.current.pickMode).toBe(null);
    expect(result.current.locations).toBeUndefined();
  });

  it('are drawn, read-only, from an explicit block left in the config', () => {
    const { result } = render({
      config: configWith([{ section_id: 3, offset: 0.1 }]),
      onConfigChange: vi.fn(),
      explicitLocationsBlockTypes: [],
    });

    expect(result.current.pickMode).toBe(null);
    expect(result.current.locations?.markers).toHaveLength(1);
    expect(result.current.locations?.onPick).toBeUndefined();
    expect(result.current.locations?.onHover).toBeUndefined();
  });
});

describe('the locations with no block open', () => {
  it('hand the host a block to add, rather than naming one itself', () => {
    const onCreateEntry = vi.fn();
    const { result } = render({ ...elsewhere, config: EMPTY, onCreateEntry });

    expect(result.current.pickMode).toBe(MorphologyLocationPickModeDict.Create);
    act(() => result.current.locations?.onPick?.(spot({ offset: 0.25 })));

    expect(onCreateEntry).toHaveBeenCalledWith('morphology_locations', {
      type: 'ExplicitMorphologyLocations',
      locations: [{ section_id: 3, offset: 0.25 }],
    });
  });

  it('refuse a marker belonging to a block that is not open', () => {
    infos.length = 0;
    const onConfigChange = vi.fn();
    const onCreateEntry = vi.fn();
    const { result } = render({
      ...elsewhere,
      config: { morphology_locations: TWO_BLOCKS } as unknown as Config,
      onConfigChange,
      onCreateEntry,
    });

    act(() => result.current.locations?.onPick?.(marker(0)));

    expect(onConfigChange).not.toHaveBeenCalled();
    expect(onCreateEntry).not.toHaveBeenCalled();
    expect(infos.join(' ')).toMatch(/belongs to "first"/);
  });

  it('offer no picking when the form cannot open the block it would create', () => {
    const { result } = render({ ...elsewhere, config: EMPTY });

    expect(result.current.pickMode).toBe(null);
    expect(result.current.locations).toBeUndefined();
  });

  it('offer no picking where the workflow has no morphology locations', () => {
    const { result } = render({ ...elsewhere, config: {} as Config, onCreateEntry: vi.fn() });

    expect(result.current.pickMode).toBe(null);
  });
});

describe('the location under the pointer', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const PREVIEW = {
    kind: 'preview',
    sectionType: SectionType.BasalDendrite,
    sonataSectionId: 3,
    offset: 0.123456,
    screen: { x: 0.5, y: 0.5 },
  };

  it('waits for the pointer to rest before offering a new block', () => {
    const { result } = render({ ...elsewhere, config: EMPTY, onCreateEntry: vi.fn() });

    act(() => result.current.locations?.onHover?.(spot()));
    expect(result.current.hover).toBe(null);
    act(() => vi.advanceTimersByTime(299));
    expect(result.current.hover).toBe(null);
    act(() => vi.advanceTimersByTime(1));
    expect(result.current.hover).toEqual(PREVIEW);
  });

  it('follows the pointer once it is up, and hides as soon as it leaves', () => {
    const { result } = render({ ...elsewhere, config: EMPTY, onCreateEntry: vi.fn() });

    act(() => result.current.locations?.onHover?.(spot()));
    act(() => vi.advanceTimersByTime(300));
    act(() => result.current.locations?.onHover?.(spot({ offset: 0.4 })));
    expect(result.current.hover).toEqual({ ...PREVIEW, offset: 0.4 });

    act(() => result.current.locations?.onHover?.(null));
    expect(result.current.hover).toBe(null);
    act(() => result.current.locations?.onHover?.(spot()));
    expect(result.current.hover).toBe(null);
  });

  it('does not wait while a block is open, and tells of a marker by its stored location', () => {
    const { result } = render({
      config: configWith([{ section_id: 3, offset: 0.5 }]),
      onConfigChange: vi.fn(),
    });

    act(() => result.current.locations?.onHover?.(marker(0)));
    expect(result.current.hover).toEqual({
      kind: 'selected',
      sectionType: SectionType.BasalDendrite,
      sonataSectionId: 3,
      offset: 0.5,
      screen: { x: 0.25, y: 0.75 },
      entry: 'block',
      index: 0,
    });
  });
});

describe('the location labels', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('follow the markers drawn, once a frame, where asked for', () => {
    const { result } = render({
      config: configWith([
        { section_id: 3, offset: 0.5 },
        { section_id: 8, offset: 0.5 },
      ]),
      showLabels: true,
    });
    const tell = result.current.locations?.onMarkersOnScreen;
    expect(tell).toBeDefined();

    act(() => {
      tell?.([
        { type: SectionType.ApicalDendrite, screen: { x: 0.1, y: 0.2 }, visible: true },
        null,
      ]);
      vi.advanceTimersByTime(20);
    });

    expect(result.current.labels).toEqual([
      {
        marker: { sectionType: SectionType.ApicalDendrite, sonataSectionId: 3, offset: 0.5 },
        color: expect.any(String),
        entry: 'block',
        index: 0,
        screen: { x: 0.1, y: 0.2 },
        visible: true,
      },
    ]);
  });

  it('keep the stored ones when generated blocks bring too many to label', () => {
    const generated = Array.from({ length: 600 }, (_, index) => ({
      section_id: 8,
      offset: 0.5,
      entry: 'sampled',
      index,
      generated: true,
    }));
    const { result } = render({
      config: configWith([{ section_id: 3, offset: 0.5 }]),
      generatedLocations: generated,
      showLabels: true,
    });
    const onScreen = {
      type: SectionType.ApicalDendrite,
      screen: { x: 0.1, y: 0.2 },
      visible: true,
    };

    act(() => {
      result.current.locations?.onMarkersOnScreen?.(generated.map(() => onScreen).concat(onScreen));
      vi.advanceTimersByTime(20);
    });

    expect(result.current.labels.map(({ marker }) => marker.sonataSectionId)).toEqual([3]);
  });

  const at = (x: number, y: number) => ({
    type: SectionType.BasalDendrite,
    screen: { x, y },
    visible: true,
  });
  const tell = (result: ReturnType<typeof render>['result'], onScreen: ReturnType<typeof at>[]) => {
    act(() => {
      result.current.locations?.onMarkersOnScreen?.(onScreen);
      vi.advanceTimersByTime(20);
    });
  };
  it('tag every location in view, each with its row number', () => {
    const { result } = render({
      config: configWith([
        { section_id: 3, offset: 0.1 },
        { section_id: 3, offset: 0.5 },
        { section_id: 8, offset: 0.5 },
      ]),
      showLabels: true,
    });
    tell(result, [at(0.1, 0.1), at(0.5, 0.5), at(0.9, 0.9)]);
    expect(result.current.labels.map(({ index }) => index)).toEqual([0, 1, 2]);
    expect(result.current.moreLabels).toBe(0);
  });
  it('drop a tag that would sit on another, and count it', () => {
    const { result } = render({
      config: configWith([
        { section_id: 3, offset: 0.1 },
        { section_id: 3, offset: 0.11 },
        { section_id: 8, offset: 0.5 },
      ]),
      showLabels: true,
    });
    tell(result, [at(0.5, 0.5), at(0.51, 0.505), at(0.9, 0.9)]);
    expect(result.current.labels.map(({ index }) => index)).toEqual([0, 2]);
    expect(result.current.moreLabels).toBe(1);
  });
  it('draw at most 30 tags and say how many more there are', () => {
    const rows = Array.from({ length: 50 }, (_, i) => ({ section_id: 3, offset: i / 100 }));
    const { result } = render({ config: configWith(rows), showLabels: true });
    // On a grid, so none covers another.
    tell(
      result,
      rows.map((_, i) => at(0.05 + (i % 10) * 0.1, 0.05 + Math.floor(i / 10) * 0.18))
    );
    expect(result.current.labels).toHaveLength(30);
    expect(result.current.moreLabels).toBe(20);
  });
  it('leave out markers behind the eye', () => {
    const { result } = render({
      config: configWith([
        { section_id: 3, offset: 0.1 },
        { section_id: 8, offset: 0.5 },
      ]),
      showLabels: true,
    });
    tell(result, [at(0.2, 0.2), { ...at(0.8, 0.8), visible: false }]);
    expect(result.current.labels).toHaveLength(1);
    expect(result.current.moreLabels).toBe(0);
  });
  it('tag only the strategy in focus while one is, and not the hidden ones', () => {
    const { result } = render({
      config: { morphology_locations: TWO_BLOCKS } as unknown as Config,
      selectedEntry: 'first',
      showLabels: true,
    });
    tell(result, [at(0.2, 0.2), at(0.8, 0.8)]);
    expect(result.current.labels.map(({ entry }) => entry)).toEqual(['first']);
    const hidden = render({
      config: { morphology_locations: TWO_BLOCKS } as unknown as Config,
      ...elsewhere,
      hiddenEntries: new Set(['first']),
      showLabels: true,
    });
    tell(hidden.result, [at(0.8, 0.8)]);
    expect(hidden.result.current.labels.map(({ entry }) => entry)).toEqual(['second']);
  });
  it('tag every block when none is in focus', () => {
    const { result } = render({
      config: { morphology_locations: TWO_BLOCKS } as unknown as Config,
      ...elsewhere,
      showLabels: true,
    });
    tell(result, [at(0.2, 0.2), at(0.8, 0.8)]);
    expect(result.current.labels.map(({ entry }) => entry)).toEqual(['first', 'second']);
  });
  it('are not asked for unless shown', () => {
    const { result } = render({ config: configWith([{ section_id: 3, offset: 0.5 }]) });
    expect(result.current.locations?.onMarkersOnScreen).toBeUndefined();
    expect(result.current.labels).toEqual([]);
  });
});

describe('per-neuron explicit locations', () => {
  const PER_NEURON = 'PerNeuronExplicitMorphologyLocations' as const;
  // The population on show starts at scene index 10, so its nodes 0 and 7 are cells 10 and 17.
  const FIRST = 10;
  const NEURONS = [FIRST, FIRST + 7];

  function perNeuronConfig(locations: unknown[]): Config {
    return { morphology_locations: { block: { type: PER_NEURON, locations } } } as Config;
  }

  function renderPerNeuron(overrides: Partial<TOptions>) {
    return render({
      cells: NEURONS,
      firstCell: FIRST,
      explicitLocationsBlockTypes: [PER_NEURON],
      singleMorphology: false,
      ...overrides,
    });
  }

  it('keeps the node id, and drops a row that has none', () => {
    const rows = readLocations(
      readEntry(
        perNeuronConfig([
          { node_id: 7, section_id: 3, offset: 0.5 },
          { section_id: 3, offset: 0.5 },
        ]),
        'block'
      )
    );

    expect(rows).toEqual([{ node_id: 7, section_id: 3, offset: 0.5 }]);
  });

  it('draws a row on its own neuron only, in that neuron’s colour', () => {
    const { result } = renderPerNeuron({
      config: perNeuronConfig([{ node_id: 7, section_id: 3, offset: 0.5 }]),
      onConfigChange: vi.fn(),
    });

    expect(result.current.locations?.markers).toEqual([
      {
        cell: FIRST + 7,
        sonataId: 3,
        offset: 0.5,
        color: morphologyLocationsNeuronColor(7),
        scale: 2.4,
      },
    ]);
    expect(morphologyLocationsNeuronColor(0)).not.toBe(morphologyLocationsNeuronColor(7));
  });

  it('draws nothing for a row whose neuron is not drawn', () => {
    const { result } = renderPerNeuron({
      config: perNeuronConfig([{ node_id: 3, section_id: 3, offset: 0.5 }]),
      onConfigChange: vi.fn(),
    });

    expect(result.current.locations?.markers).toEqual([]);
  });

  it('keeps markers in step with their rows past a row that is not drawn', () => {
    const config = perNeuronConfig([
      { node_id: 3, section_id: 3, offset: 0.5 },
      { node_id: 0, section_id: 3, offset: 0.5 },
      { node_id: 7, section_id: 3, offset: 0.5 },
    ]);
    let next: Config | undefined;
    const { result } = renderPerNeuron({
      config,
      onConfigChange: (updater) => {
        next = updater(config);
      },
    });

    // Node 3 is not drawn, so marker 1 is node 7's.
    act(() => result.current.locations?.onPick?.(marker(1)));

    expect(readLocations(readEntry(next, 'block'))).toEqual([
      { node_id: 3, section_id: 3, offset: 0.5 },
      { node_id: 0, section_id: 3, offset: 0.5 },
    ]);
  });

  it('records the neuron a click landed on', () => {
    const config = perNeuronConfig([{ node_id: 0, section_id: 3, offset: 0.5 }]);
    let next: Config | undefined;
    const { result } = renderPerNeuron({
      config,
      onConfigChange: (updater) => {
        next = updater(config);
      },
    });

    act(() => result.current.locations?.onPick?.(spot({ cell: FIRST + 7, offset: 0.25 })));

    expect(readLocations(readEntry(next, 'block'))).toEqual([
      { node_id: 0, section_id: 3, offset: 0.5 },
      { node_id: 7, section_id: 3, offset: 0.25 },
    ]);
  });

  it('removes the clicked neuron’s row, not another neuron’s at the same spot', () => {
    const config = perNeuronConfig([
      { node_id: 0, section_id: 3, offset: 0.5 },
      { node_id: 7, section_id: 3, offset: 0.5 },
    ]);
    let next: Config | undefined;
    const { result } = renderPerNeuron({
      config,
      onConfigChange: (updater) => {
        next = updater(config);
      },
    });

    act(() => result.current.locations?.onPick?.(marker(1)));

    expect(readLocations(readEntry(next, 'block'))).toEqual([
      { node_id: 0, section_id: 3, offset: 0.5 },
    ]);
  });

  it('starts a per-neuron block while the form is on locations with none open', () => {
    const onCreateEntry = vi.fn();
    const { result } = renderPerNeuron({ selectedEntry: undefined, config: EMPTY, onCreateEntry });

    act(() => result.current.locations?.onPick?.(spot({ cell: FIRST + 7, offset: 0.25 })));

    expect(onCreateEntry).toHaveBeenCalledWith('morphology_locations', {
      type: PER_NEURON,
      locations: [{ node_id: 7, section_id: 3, offset: 0.25 }],
    });
  });

  it('names the neuron under the pointer, and on each label', () => {
    vi.useFakeTimers();
    try {
      const { result } = renderPerNeuron({
        config: perNeuronConfig([{ node_id: 7, section_id: 3, offset: 0.5 }]),
        onConfigChange: vi.fn(),
        showLabels: true,
      });

      act(() => result.current.locations?.onHover?.(spot({ cell: FIRST + 7 })));
      expect(result.current.hover?.nodeId).toBe(7);
      // Another population's cell has no node id a row could name.
      act(() => result.current.locations?.onHover?.(spot({ cell: 2 })));
      expect(result.current.hover?.nodeId).toBeUndefined();
      expect(result.current.hover?.foreign).toBe(true);

      act(() => {
        result.current.locations?.onMarkersOnScreen?.([
          { type: SectionType.BasalDendrite, screen: { x: 0.1, y: 0.2 }, visible: true },
        ]);
        vi.advanceTimersByTime(20);
      });
      expect(result.current.labels[0]?.marker.nodeId).toBe(7);
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not write a per-neuron pick into a plain explicit block', () => {
    const { result } = renderPerNeuron({
      config: configWith([{ section_id: 3, offset: 0.5 }]),
      onConfigChange: vi.fn(),
    });

    expect(result.current.pickMode).toBe(null);
  });

  it('says an open plain block cannot be edited here, rather than to open it', () => {
    infos.length = 0;
    const onConfigChange = vi.fn();
    const { result } = renderPerNeuron({
      config: configWith([{ section_id: 3, offset: 0.5 }]),
      onConfigChange,
      onCreateEntry: vi.fn(),
    });

    act(() => result.current.locations?.onPick?.(marker(0)));

    expect(onConfigChange).not.toHaveBeenCalled();
    expect(infos.join(' ')).toMatch(/cannot be edited from the 3D viewer/);
  });

  it('leaves cell clicks to the scene elsewhere in the form', () => {
    const { result } = renderPerNeuron({ ...elsewhere, config: EMPTY, onCreateEntry: vi.fn() });

    expect(result.current.pickMode).toBe(null);
  });
});

describe('a marker clicked that belongs to another block', () => {
  const GENERATED_CONFIG = {
    morphology_locations: {
      sampled: { type: 'RandomMorphologyLocations' },
      ...TWO_BLOCKS,
    },
    synapse_groups: {
      group: { placement_strategy: { block_name: 'first' } },
    },
  } as unknown as Config;
  // Marker 0 is explicit 'first', 1 is explicit 'second', 2 is generated 'sampled'.
  const GENERATED = [{ section_id: 3, offset: 0.4, entry: 'sampled', index: 0, generated: true }];
  const ORDER = { first: 0, second: 1, sampled: 2 };

  const open = (overrides: Partial<TOptions>) => {
    infos.length = 0;
    const onOpenBlock = vi.fn();
    const onConfigChange = vi.fn();
    const onCreateEntry = vi.fn();
    const rendered = render({
      config: GENERATED_CONFIG,
      generatedLocations: GENERATED,
      onOpenBlock,
      onConfigChange,
      onCreateEntry,
      ...overrides,
    });
    return { ...rendered, onOpenBlock, onConfigChange, onCreateEntry };
  };

  it('opens a generated block, with the camera, the rows and the toast left alone', () => {
    const { result, onOpenBlock, onConfigChange } = open({ selectedEntry: 'first' });

    act(() => result.current.locations?.onPick?.(marker(ORDER.sampled)));

    expect(onOpenBlock).toHaveBeenCalledExactlyOnceWith('morphology_locations', 'sampled');
    expect(onConfigChange).not.toHaveBeenCalled();
    expect(infos).toEqual([]);
    // The hook has no camera: a request to frame would be `locations.focus`, which it never sets.
    expect(result.current.locations).not.toHaveProperty('focus');
  });

  it('opens an explicit block and never removes its row', () => {
    const { result, onOpenBlock, onConfigChange } = open({ selectedEntry: 'first' });

    act(() => result.current.locations?.onPick?.(marker(ORDER.second)));

    expect(onOpenBlock).toHaveBeenCalledExactlyOnceWith('morphology_locations', 'second');
    expect(onConfigChange).not.toHaveBeenCalled();
    expect(infos).toEqual([]);
  });

  it('keeps the open generated block open, and its rows as they are', () => {
    const { result, onOpenBlock, onConfigChange } = open({ selectedEntry: 'sampled' });

    act(() => result.current.locations?.onPick?.(marker(ORDER.sampled)));

    expect(onOpenBlock).not.toHaveBeenCalled();
    expect(onConfigChange).not.toHaveBeenCalled();
  });

  it('removes a row of the open explicit block, and adds one from the surface', () => {
    const config = configWith([
      { section_id: 3, offset: 0.5 },
      { section_id: 4, offset: 0.6 },
    ]);
    const writes: Config[] = [];
    const { result, onOpenBlock } = open({
      config,
      generatedLocations: [],
      onConfigChange: (updater) => writes.push(updater(config)),
    });

    act(() => result.current.locations?.onPick?.(marker(0)));
    act(() => result.current.locations?.onPick?.(spot()));

    expect(readLocations(readEntry(writes[0], 'block'))).toEqual([{ section_id: 4, offset: 0.6 }]);
    expect(readLocations(readEntry(writes[1], 'block'))).toHaveLength(3);
    expect(onOpenBlock).not.toHaveBeenCalled();
  });

  it('stays on a synapse group for a marker of its referenced strategy', () => {
    const { result, onOpenBlock, onConfigChange, onCreateEntry } = open({
      selectedRootElement: 'synapse_groups',
      selectedEntry: 'group',
    });

    act(() => result.current.locations?.onPick?.(marker(ORDER.first)));

    expect(onOpenBlock).not.toHaveBeenCalled();
    expect(onConfigChange).not.toHaveBeenCalled();
    expect(onCreateEntry).not.toHaveBeenCalled();
    expect(infos).toEqual([]);
  });

  it('opens the strategy of a marker that a synapse group does not reference', () => {
    const { result, onOpenBlock } = open({
      selectedRootElement: 'synapse_groups',
      selectedEntry: 'group',
    });

    act(() => result.current.locations?.onPick?.(marker(ORDER.sampled)));
    act(() => result.current.locations?.onPick?.(marker(ORDER.second)));

    expect(onOpenBlock).toHaveBeenNthCalledWith(1, 'morphology_locations', 'sampled');
    expect(onOpenBlock).toHaveBeenNthCalledWith(2, 'morphology_locations', 'second');
  });

  it('opens the block of a marker clicked with no block or group open', () => {
    const { result, onOpenBlock, onCreateEntry } = open({ ...elsewhere });

    act(() => result.current.locations?.onPick?.(marker(ORDER.first)));

    expect(onOpenBlock).toHaveBeenCalledExactlyOnceWith('morphology_locations', 'first');
    expect(onCreateEntry).not.toHaveBeenCalled();
  });

  it('keeps the toast where the form cannot open blocks', () => {
    const { result, onConfigChange } = open({ selectedEntry: 'first', onOpenBlock: undefined });

    act(() => result.current.locations?.onPick?.(marker(ORDER.sampled)));
    act(() => result.current.locations?.onPick?.(marker(ORDER.second)));

    expect(onConfigChange).not.toHaveBeenCalled();
    expect(infos[0]).toMatch(/change its parameters/i);
    expect(infos[1]).toMatch(/belongs to "second"/);
  });
});
