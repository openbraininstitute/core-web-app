'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { match } from 'ts-pattern';

import { useAppMessage } from '@/components/notification';
import {
  dimMarkerColor,
  morphologyLocationMarkerColor,
  morphologyLocationsNeuronColor,
} from '@/features/scan-config/components/color-by/palette';
import {
  DEFAULT_MORPHOLOGY_LOCATION_SIZE,
  MORPHOLOGY_LOCATION_SIZE_SCALE,
  normalizeMorphologyLocationSize,
} from '@/features/scan-config/components/color-by/use-viewer-config';
import {
  collectLocations,
  emphasizedLocationEntry,
  type IFormBindingOptions,
  type IStoredLocation,
  type ITaggedLocation,
  isExplicitLocationsBlockType,
  locationPickBlockType,
  MORPHOLOGY_LOCATIONS_CONFIG_KEY,
  MorphologyLocationPickModeDict,
  morphologyLocationPickMode,
  PER_NEURON_EXPLICIT_BLOCK_TYPE,
  readEntry,
  readLocations,
  readLocationsDictionary,
  type TExplicitLocationsBlockType,
  type TMorphologyLocationPickModeDict,
} from '@/features/scan-config/components/model-preview/morphology-locations-block';

import { isTargetableSectionType, sectionTypeLabel } from '../section-type-label';

import type { LocationHit, LocationOptions } from '@/features/circuit-viewer/morphologies/pointer';
import type {
  LocationMarker,
  MarkerOnScreen,
  ScreenPoint,
  ViewLocations,
} from '@/features/circuit-viewer/morphologies/types';
import type { SectionType } from '@/features/circuit-viewer/section-type';
import type { MorphologyLocationSize } from '@/features/scan-config/components/color-by/types';
import type { Config } from '@/features/scan-config/types';

interface Options extends IFormBindingOptions {
  /** The cells a location applies to: those of the population on show that have a morphology. */
  cells: readonly number[];
  /** The scene index of node 0 of the population on show, so a cell's SONATA node id is `cell - firstCell`. */
  firstCell: number;
  /** Canvas background, so a marker that recedes stays visible against it. */
  backgroundColor: string;
  /** Marker size, from the viewer settings control. */
  markerSize?: MorphologyLocationSize;
  /** Whether to tag each location with its section, from the viewer settings toggle. */
  showLabels?: boolean;
  /** Locations previewed from the generated blocks, drawn beside the stored ones but read-only. */
  generatedLocations?: ITaggedLocation[];
  /** Blocks whose stored markers are not drawn, so the legend can hide them. Picks keep their row indices. */
  hiddenEntries?: ReadonlySet<string>;
}

const NO_LOCATIONS: ITaggedLocation[] = [];

/**
 * Above this many markers the tags cover the cell, and tracking them costs a pass per frame. A
 * generated block can reach it on its own, so it takes only its own tags away, not the stored ones.
 */
const MAX_LABELLED_MARKERS = 500;
/**
 * Most tags drawn at once, and the box, as a share of the view, around a drawn tag in which no other is drawn: about
 * one two-line tag's size on a 1000 by 600 px view.
 */
const MAX_SHOWN_LABELS = 30;
const LABEL_GAP = { x: 0.09, y: 0.05 };
/**
 * How large the dots of the strategy in focus, and of the others, are drawn against an idle dot (2.5 px across). The
 * strategy in focus is drawn at `EMPHASIZED_MARKER_SCALE` (about 6 px) up to `EMPHASIS_FULL_UP_TO` markers, and less
 * by `EMPHASIS_DROP_PER_DECADE` for each tenfold more, down to `EMPHASIZED_MARKER_SCALE_DENSE` (about 3.25 px), so that
 * a dense strategy in focus does not bury its morphology. Its colour against the others' muted one does the rest.
 */
const EMPHASIZED_MARKER_SCALE = 2.4;
const EMPHASIZED_MARKER_SCALE_DENSE = 1.3;
const EMPHASIS_FULL_UP_TO = 50;
const EMPHASIS_DROP_PER_DECADE = 0.6;
const DIMMED_MARKER_SCALE = 0.85;
/** The scale of the markers of a strategy in focus that has `count` of them. */
export function emphasizedMarkerScale(count: number): number {
  const decades = Math.log10(Math.max(count, EMPHASIS_FULL_UP_TO) / EMPHASIS_FULL_UP_TO);
  return Math.max(
    EMPHASIZED_MARKER_SCALE_DENSE,
    EMPHASIZED_MARKER_SCALE - EMPHASIS_DROP_PER_DECADE * decades
  );
}

/** The morphology location under the pointer: one stored, or one a click would add. */
export interface LocationHover {
  kind: 'selected' | 'preview';
  sectionType?: SectionType;
  sonataSectionId?: number;
  offset: number;
  screen: ScreenPoint;
  /** Previewed from a generated block, so it moves with that block's parameters. */
  generated?: boolean;
  /** The SONATA node id the location is on, where the block stores one per row. */
  nodeId?: number;
  /** The block a stored location belongs to, and its row there from 0. */
  entry?: string;
  index?: number;
  /** On a cell of another population, where a click places nothing. */
  foreign?: boolean;
}

/** A stored location's tag, where its marker is drawn. */
export interface LocationLabel {
  marker: {
    sectionType?: SectionType;
    sonataSectionId?: number;
    offset?: number;
    nodeId?: number;
  };
  /** The marker's colour, as drawn, for the tag's accent. */
  color?: string;
  /** The block the location belongs to and its row there, from 0. */
  entry: string;
  index: number;
  screen: ScreenPoint;
  visible: boolean;
}

/**
 * The tags to draw out of those of the markers drawn, and how many more would have been drawn.
 *
 * Only markers in view count. While a strategy is in focus (`emphasized`) and has markers in view, the others are not
 * tagged, as their markers are muted. Of the rest, a tag is dropped when an earlier one lies within `LABEL_GAP` of it,
 * and at most `MAX_SHOWN_LABELS` are drawn; the dropped ones are counted in `more`.
 */
export function selectLabels(
  labels: readonly LocationLabel[],
  emphasized?: string
): { shown: LocationLabel[]; more: number } {
  const inView = labels.filter(({ visible }) => visible);
  const focused = inView.filter(({ entry }) => entry === emphasized);
  const candidates = focused.length > 0 ? focused : inView;
  const shown: LocationLabel[] = [];
  for (const label of candidates) {
    if (shown.length >= MAX_SHOWN_LABELS) break;
    const covered = shown.some(
      ({ screen }) =>
        Math.abs(screen.x - label.screen.x) < LABEL_GAP.x &&
        Math.abs(screen.y - label.screen.y) < LABEL_GAP.y
    );
    if (!covered) shown.push(label);
  }
  return { shown, more: candidates.length - shown.length };
}
/** Pointer rest time before the hover popover appears. The hand cursor waits only on the pick under the pointer. */
const HOVER_REST_DELAY_IN_MS = 300;

/** A marker's location, and the block and row it came from. */
interface Stored {
  sonataId: number;
  offset: number;
  entry: string;
  locationIndex: number;
  generated?: boolean;
  /** The row's `node_id`; unset for a row of a plain explicit block. */
  nodeId?: number;
  /** The marker's colour as drawn. */
  color: string;
}

const pickable: LocationOptions['pickable'] = (spot) => isTargetableSectionType(spot.type);

/**
 * Two-way binding between the 3D view and an `ExplicitMorphologyLocations` or `PerNeuronExplicitMorphologyLocations`
 * block: the open one where this model can fill it, else the first of `explicitLocationsBlockTypes`.
 *
 * Clicking a neurite adds a location to the open block, and the block's rows come back as markers. The config is the
 * only source of truth, so the list and the 3D view cannot drift apart. With no block open, a click creates one. Locations previewed from
 * generated blocks are drawn the same way but cannot be picked.
 *
 * `locations` is `undefined` when there is nothing to draw and nothing to pick.
 *
 * A plain explicit row has a section id and an offset but no cell, so it applies to every morphology in the neuron set,
 * which is only unambiguous for one cell. A per-neuron row also carries the node id of the cell it was clicked on, so it
 * is drawn on that cell alone, in that cell's colour.
 */
export function useLocationSelection({
  config,
  onConfigChange,
  selectedRootElement,
  selectedEntry,
  onCreateEntry,
  onOpenBlock,
  explicitLocationsBlockTypes,
  singleMorphology,
  cells,
  firstCell,
  backgroundColor,
  markerSize = DEFAULT_MORPHOLOGY_LOCATION_SIZE,
  showLabels = false,
  generatedLocations = NO_LOCATIONS,
  hiddenEntries,
}: Options): {
  locations: ViewLocations | undefined;
  /** The block each marker belongs to, in the markers' order: a marker's index in `locations` finds its block. */
  markerEntries: readonly string[];
  hover: LocationHover | null;
  labels: LocationLabel[];
  /** Locations in view that have no tag, for want of room. */
  moreLabels: number;
  pickMode: TMorphologyLocationPickModeDict;
  /** The block type a pick writes, so the popover can name a new one. */
  blockType: TExplicitLocationsBlockType | null;
} {
  const message = useAppMessage();
  const [hover, setHover] = useState<LocationHover | null>(null);
  const [labels, setLabels] = useState<LocationLabel[]>([]);
  const binding = {
    config,
    selectedRootElement,
    selectedEntry,
    onConfigChange,
    onCreateEntry,
    explicitLocationsBlockTypes,
    singleMorphology,
  };
  const pickMode = morphologyLocationPickMode(binding);
  const blockType = locationPickBlockType(binding);
  const canEdit = pickMode === MorphologyLocationPickModeDict.Edit;
  const perNeuron = blockType === PER_NEURON_EXPLICIT_BLOCK_TYPE;
  // A cell's node id, or null off the population locations are placed on, whose node ids no row can name.
  const nodeOf = useCallback(
    (cell: number) => (cells.includes(cell) ? cell - firstCell : null),
    [cells, firstCell]
  );
  // Read through the dictionary, not `config`: an edit elsewhere in the form must not rebuild the markers.
  const dictionary = readLocationsDictionary(config);
  const storedLocations = useMemo<ITaggedLocation[]>(
    () => [
      // Filtered before the markers are numbered, so a marker's index still finds its own row.
      ...collectLocations(dictionary).filter(({ entry }) => !hiddenEntries?.has(entry)),
      ...generatedLocations,
    ],
    [dictionary, generatedLocations, hiddenEntries]
  );
  // The strategy to draw in full colour: the open block, or the one the open synapse group places on.
  const emphasized = emphasizedLocationEntry(binding);
  const ownLocationCount = readLocations(readEntry(config, selectedEntry)).length;

  // In step: the view tells of a marker by its index.
  const { markers, stored, ownMarkers } = useMemo(() => {
    const all: { markers: LocationMarker[]; stored: Stored[]; ownMarkers: number } = {
      markers: [],
      stored: [],
      ownMarkers: 0,
    };
    // Once a block, or a block's neuron: a generated block can hold thousands of markers, and receding is not free.
    const colors = new Map<string, string>();
    // The strategy in focus is drawn larger, the less so the more markers it has, and the others smaller.
    let focused = 0;
    if (emphasized !== undefined) {
      for (const location of storedLocations) {
        if (location.entry === emphasized)
          focused += location.node_id === undefined ? cells.length : 1;
      }
    }
    const emphasizedScale = emphasizedMarkerScale(focused);
    const scaleOf = (entry: string) =>
      match({ idle: emphasized === undefined, own: entry === emphasized })
        .with({ idle: true }, () => 1)
        .with({ own: true }, () => emphasizedScale)
        .otherwise(() => DIMMED_MARKER_SCALE);
    const neuronColor = (nodeId: number, own: boolean) =>
      emphasized === undefined || own
        ? morphologyLocationsNeuronColor(nodeId)
        : dimMarkerColor(morphologyLocationsNeuronColor(nodeId), backgroundColor);
    const colorOf = (entry: string, nodeId: number | undefined) => {
      const key = nodeId === undefined ? entry : `${entry}\0${nodeId}`;
      let color = colors.get(key);
      if (color === undefined) {
        // Coloured by neuron where the row names one, so points read as belonging to their cell.
        color =
          nodeId === undefined
            ? morphologyLocationMarkerColor(entry, emphasized, backgroundColor)
            : neuronColor(nodeId, entry === selectedEntry);
        colors.set(key, color);
      }
      return color;
    };
    // A Set: per-neuron rows look their cell up once each.
    const inScene = new Set(cells);
    for (const location of storedLocations) {
      const nodeId = location.node_id;
      // A per-neuron row sits on its own neuron, and is not drawn while that neuron is not.
      const targets = nodeId === undefined ? cells : [firstCell + nodeId];
      for (const cell of targets) {
        if (nodeId !== undefined && !inScene.has(cell)) continue;
        const color = colorOf(location.entry, nodeId);
        all.markers.push({
          cell,
          sonataId: location.section_id,
          offset: location.offset,
          color,
          scale: scaleOf(location.entry),
        });
        all.stored.push({
          sonataId: location.section_id,
          offset: location.offset,
          entry: location.entry,
          locationIndex: location.index,
          generated: location.generated,
          nodeId,
          color,
        });
        if (!location.generated) all.ownMarkers++;
      }
    }
    return all;
  }, [storedLocations, cells, firstCell, selectedEntry, emphasized, backgroundColor]);

  const onPick = useCallback(
    (hit: LocationHit) => {
      let location: IStoredLocation;
      let existing: Stored | undefined;
      if ('marker' in hit) {
        existing = stored[hit.marker];
        if (!existing) return;
        const owner = existing.entry;
        const isOpenBlock =
          selectedRootElement === MORPHOLOGY_LOCATIONS_CONFIG_KEY && owner === selectedEntry;
        // An open synapse group's own strategy: inspection only, which the hover popover gives.
        if (
          !isOpenBlock &&
          selectedRootElement !== MORPHOLOGY_LOCATIONS_CONFIG_KEY &&
          owner === emphasized
        )
          return;
        // Another block's marker opens that block, with the camera and every row left as they are.
        if (!isOpenBlock && onOpenBlock) {
          onOpenBlock(MORPHOLOGY_LOCATIONS_CONFIG_KEY, owner);
          return;
        }
        // A generated location moves with its block's parameters, so a click has nothing to offer.
        if (existing.generated) {
          message.info(`"${owner}" places this location. Change its parameters to move it.`);
          return;
        }
        if (!isOpenBlock) {
          message.info(`That location belongs to "${owner}". Open that block to edit it.`);
          return;
        }
        // Open, but of a kind this model's picks cannot fill: plain rows on several neurons, say.
        if (!canEdit) {
          message.info(`"${existing.entry}" cannot be edited from the 3D viewer on this model.`);
          return;
        }
        if (ownLocationCount <= 1) {
          message.info('At least one location is required — edit this one instead of removing it.');
          return;
        }
        location = {
          ...(existing.nodeId === undefined ? {} : { node_id: existing.nodeId }),
          section_id: existing.sonataId,
          offset: existing.offset,
        };
      } else {
        const { spot } = hit;
        // The view picks on whatever cell the tap landed near, and the scene holds every population's cells. Only
        // these carry section ids the rows can be read against.
        const node = nodeOf(spot.cell);
        if (node === null) {
          message.info('Locations are placed on the circuit’s biophysical population only.');
          return;
        }
        if (spot.sonataId === null) {
          message.info(
            'This circuit does not report SONATA section ids yet, so locations cannot be picked here.'
          );
          return;
        }
        if (!isTargetableSectionType(spot.type)) {
          message.info(
            `${sectionTypeLabel(spot.type) ?? 'This section'} is not supported yet, please pick a basal or apical dendrite.`
          );
          return;
        }
        location = {
          // The cell the tap landed on is the neuron the point belongs to.
          ...(perNeuron ? { node_id: node } : {}),
          section_id: spot.sonataId,
          offset: Number(spot.offset.toFixed(4)),
        };
      }
      if (!canEdit) {
        if (!blockType) return;
        onCreateEntry?.(MORPHOLOGY_LOCATIONS_CONFIG_KEY, {
          type: blockType,
          locations: [location],
        });
        return;
      }
      const entry = selectedEntry;
      if (!onConfigChange || !entry) return;
      onConfigChange((previous) => writeLocation(previous, entry, location, existing));
    },
    [
      onConfigChange,
      selectedEntry,
      selectedRootElement,
      emphasized,
      onOpenBlock,
      message,
      ownLocationCount,
      canEdit,
      onCreateEntry,
      nodeOf,
      stored,
      perNeuron,
      blockType,
    ]
  );

  // Mirrors `hover !== null`, which only this handler sets, so it cannot go stale. A ref and not the state itself:
  // reading state here would rebuild the handler on every hover, and the view's pointer is tracked again whenever it
  // changes.
  const hoverVisible = useRef(false);
  const restTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const onHover = useCallback(
    (hit: LocationHit | null) => {
      clearTimeout(restTimer.current);
      restTimer.current = undefined;
      const next = hit && hoverOf(hit, stored, nodeOf, perNeuron);

      if (next && !canEdit && !hoverVisible.current) {
        restTimer.current = setTimeout(() => {
          restTimer.current = undefined;
          hoverVisible.current = true;
          setHover(next);
        }, HOVER_REST_DELAY_IN_MS);
        return;
      }

      hoverVisible.current = next !== null;
      setHover(next);
    },
    [canEdit, stored, nodeOf, perNeuron]
  );

  const labelsGenerated = markers.length <= MAX_LABELLED_MARKERS;
  const labelledCount = labelsGenerated ? markers.length : ownMarkers;
  const labelled = showLabels && labelledCount > 0 && labelledCount <= MAX_LABELLED_MARKERS;

  const pendingLabels = useRef<LocationLabel[] | null>(null);
  const labelFrame = useRef<number | null>(null);
  const onMarkersOnScreen = useCallback(
    (onScreen: readonly (MarkerOnScreen | null)[]) => {
      pendingLabels.current = onScreen.flatMap((marker, index) =>
        marker && stored[index] && (labelsGenerated || !stored[index].generated)
          ? [
              {
                marker: {
                  sectionType: marker.type,
                  sonataSectionId: stored[index].sonataId,
                  offset: stored[index].offset,
                  nodeId: stored[index].nodeId,
                },
                color: stored[index].color,
                entry: stored[index].entry,
                index: stored[index].locationIndex,
                screen: marker.screen,
                visible: marker.visible,
              },
            ]
          : []
      );
      if (labelFrame.current !== null) return;
      labelFrame.current = requestAnimationFrame(() => {
        labelFrame.current = null;
        if (pendingLabels.current) setLabels(pendingLabels.current);
      });
    },
    [stored, labelsGenerated]
  );

  // Chosen on every change of focus, which the view does not tell of: the markers have not moved.
  const tags = useMemo(() => selectLabels(labels, emphasized), [labels, emphasized]);
  useEffect(
    () => () => {
      if (labelFrame.current !== null) cancelAnimationFrame(labelFrame.current);
      clearTimeout(restTimer.current);
    },
    []
  );

  // Without `onPick` the view draws the markers read-only: no picking, no hand cursor.
  const locations = useMemo(
    (): ViewLocations | undefined =>
      markers.length === 0 && pickMode === null
        ? undefined
        : {
            markers,
            scale: MORPHOLOGY_LOCATION_SIZE_SCALE[normalizeMorphologyLocationSize(markerSize)],
            onMarkersOnScreen: labelled ? onMarkersOnScreen : undefined,
            onPick: pickMode ? onPick : undefined,
            onHover: pickMode ? onHover : undefined,
            pickable,
          },
    [pickMode, markers, onPick, markerSize, labelled, onMarkersOnScreen, onHover]
  );

  const markerEntries = useMemo(() => stored.map(({ entry }) => entry), [stored]);
  return {
    locations,
    markerEntries,
    hover: pickMode ? hover : null,
    labels: labelled ? tags.shown : [],
    moreLabels: labelled ? tags.more : 0,
    pickMode,
    blockType,
  };
}

/** What the popover says of a hit. */
function hoverOf(
  hit: LocationHit,
  stored: readonly Stored[],
  nodeOf: (cell: number) => number | null,
  perNeuron: boolean
): LocationHover | null {
  if ('spot' in hit) {
    const { spot } = hit;
    const node = nodeOf(spot.cell);
    return {
      kind: 'preview',
      sectionType: spot.type,
      sonataSectionId: spot.sonataId ?? undefined,
      offset: spot.offset,
      screen: spot.screen,
      nodeId: perNeuron && node !== null ? node : undefined,
      foreign: node === null || undefined,
    };
  }
  const location = stored[hit.marker];
  if (!location) return null;
  return {
    kind: 'selected',
    sectionType: hit.type,
    sonataSectionId: location.sonataId,
    offset: location.offset,
    screen: hit.screen,
    generated: location.generated,
    nodeId: location.nodeId,
    entry: location.entry,
    index: location.locationIndex,
  };
}

/**
 * The config with `location` added to `entry`, or with `existing` removed from it.
 *
 * Returns `previous` unchanged when it will not act: the block is gone or no longer explicit, the marker's row moved,
 * or it is the last row, which the backend requires.
 */
function writeLocation(
  previous: Config,
  entry: string,
  location: IStoredLocation,
  existing?: Stored
): Config {
  const blocks = readLocationsDictionary(previous);
  const current = blocks?.[entry] as Record<string, unknown> | undefined;
  if (!blocks || !current || !isExplicitLocationsBlockType(current.type)) return previous;

  const rows = readLocations(current);
  let next: IStoredLocation[];
  if (existing) {
    const removed = rowOf(rows, existing);
    // `-1` would splice off the last row instead of the one that moved.
    if (removed < 0) return previous;
    next = rows.toSpliced(removed, 1);
  } else {
    next = [...rows, location];
  }
  if (next.length === 0) return previous;

  return {
    ...previous,
    [MORPHOLOGY_LOCATIONS_CONFIG_KEY]: {
      ...blocks,
      [entry]: { ...current, locations: next },
    },
  } as Config;
}

function rowOf(
  locations: IStoredLocation[],
  { locationIndex, offset, sonataId, nodeId }: Stored
): number {
  const matches = (location: IStoredLocation) =>
    location.node_id === nodeId && location.section_id === sonataId && location.offset === offset;
  const candidate = locations[locationIndex];
  if (candidate && matches(candidate)) return locationIndex;
  return locations.findIndex(matches);
}
