import { useAtomValue, useSetAtom } from 'jotai';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { populationRanges } from '@/features/circuit-viewer/morphologies/cell-colors';
import { LazyCircuitCells } from '@/features/circuit-viewer/morphologies/lazy-circuit-cells';
import { PLACEHOLDER_SOMA_RADIUS } from '@/features/circuit-viewer/morphologies/load/place-trees';
import { sectionNumbered } from '@/features/circuit-viewer/morphologies/sections';
import { useCellClick } from '@/features/circuit-viewer/morphologies/use-cell-click';
import { useTreeMorphologies } from '@/features/circuit-viewer/morphologies/use-tree-morphologies';
import { DEFAULT_NEURON_COLOR } from '@/features/scan-config/components/color-by/palette';
import { DEFAULT_ELECTRODE_RADIUS } from '@/features/scan-config/components/color-by/use-viewer-config';
import { useMorphologyLocationPreviews } from '@/features/scan-config/components/hooks/use-morphology-location-previews';
import { usePublishAnchor } from '@/features/scan-config/components/model-preview/circuit-scene-anchor';
import { scanValueSelectionAtom } from '@/features/scan-config/components/model-preview/electrode-locations-overlay';
import {
  collectLocations,
  EXPLICIT_BLOCK_TYPE,
  emphasizedLocationEntry,
  groupsUsingBlock,
  hasSynapseGroups,
  hiddenLocationNodesAtom,
  type ISweepDimension,
  isExplicitLocationsBlockType,
  MORPHOLOGY_LOCATIONS_CONFIG_KEY,
  readEntry,
  readGeneratedBlocks,
  readLocationsDictionary,
  sweepDimensions,
} from '@/features/scan-config/components/model-preview/morphology-locations-block';
import { NoPositionsNotice } from '@/features/scan-config/components/shared/no-positions-notice';
import { UnplacedPopulationsNotice } from '@/features/scan-config/components/shared/unplaced-populations-notice';
import { VisualizationLoadingIndicator } from '@/features/scan-config/components/shared/visualization-loading-indicator';

import { GeneratedLocationsLegend } from './morphology-location/generated-legend';
import { MorphologyLocationLabels } from './morphology-location/labels';
import { MorphologyLocationPopover } from './morphology-location/popover';
import { MorphologyLocationPreviewStatus } from './morphology-location/preview-status';
import { useLocationFocus } from './morphology-location/use-location-focus';
import { useLocationSelection } from './morphology-location/use-location-selection';
import {
  circuitDrawsSynapses,
  useMemodelVisualizationSource,
  useSmallCircuitSource,
} from './sources';
import { SynapseLegend } from './synapse-legend';

import type {
  CircuitCellsHostProps,
  CircuitViewerHostProps,
} from '@/features/circuit-viewer/host-props';
import type { LocationHit } from '@/features/circuit-viewer/morphologies/pointer';
import type {
  LocationMarker,
  Population,
  ViewLocations,
} from '@/features/circuit-viewer/morphologies/types';
import type { ViewerTheme } from '@/features/scan-config/components/color-by/contrast';
import type { MorphologyLocationSize } from '@/features/scan-config/components/color-by/types';
import type { IFormBindingOptions } from '@/features/scan-config/components/model-preview/morphology-locations-block';
import type { SmallCircuitSource } from './sources';

/** Nothing hidden, shared so the initial state is one object rather than one per viewer. */
const EMPTY_LABELS: ReadonlySet<string> = new Set();
const NO_POPULATIONS: Population[] = [];
const NO_POPULATION_NAMES: readonly string[] = [];

interface CircuitVizProps extends CircuitViewerHostProps, CircuitCellsHostProps {
  /**
   * Binding for picking morphology locations in 3D.
   *
   * Resolved here rather than in the parent because both the markers and the pick handler
   * need the loaded cells, which only this component has.
   */
  morphologyLocations?: IMorphologyLocationsBinding;
  /** Morph the cell into a dendrogram of the same segments. */
  dendrogram?: boolean;
  /**
   * The host chrome's top-right column, which the legends flow into under the colour-by key so
   * the open key cannot cover them. Undefined when the host draws nothing there, and the legends
   * take the corner themselves; null while it mounts.
   */
  legendTarget?: HTMLElement | null;
  /** Background-derived chrome theme for the legends; null keeps the fixed light styling. */
  theme?: ViewerTheme | null;
  /**
   * Balls on cells of the population on show, each at a section and an offset along it in a
   * colour of its own: a compartment report's locations, coloured by their values as it plays.
   * In place of the form's morphology locations.
   */
  locationMarkers?: readonly SceneLocationMarker[];
  /** Told the key of a ball clicked, which then counts as no click on its cell. */
  onLocationClick?: (key: number) => void;
  /** Told the key of the ball under the pointer, and null once it leaves them. */
  onLocationHover?: (key: number | null) => void;
}

/**
 * A ball on a cell of the population on show: its key, such as the trace it plays, its node
 * index, SONATA section id, offset and colour.
 */
export type SceneLocationMarker = {
  key: number;
  nodeId: number;
  sectionId: number;
  offset: number;
  color: string;
};

/** A ball as the view draws it, on the scene's cell, its key along. */
type SceneBall = LocationMarker & { key: number };

export interface IMorphologyLocationsBinding extends IFormBindingOptions {
  /** Marker size, from the viewer settings control. */
  markerSize?: MorphologyLocationSize;
  /** Show a `Type[section]` tag beside each location, from the viewer settings toggle. */
  showLabels?: boolean;
}

/**
 * Small-circuit GPU surface.
 *
 * Node placement and synapses are read from the circuit's own SONATA files — placement
 * through the shared nodes worker, which the nodes table and colour-by already have the
 * file open in. Morphologies come from OBI-One `/circuit/viz`, whose sections carry the
 * `sonata_section_id` a click needs to become a morphology location.
 */
export function CircuitVisualization({
  populations,
  hiddenPopulations,
  shownCells,
  highlightedCell,
  recededColor,
  onPopulationClick,
  nodeColors,
  onSubjectCellClick,
  onPositionlessPopulationsChange,
  locationMarkers,
  onLocationClick,
  onLocationHover,
  ...props
}: CircuitVizProps) {
  const source = useSmallCircuitSource({
    circuit: props.circuit,
    population: props.population,
    populations,
    hiddenPopulations,
    shownCells,
    highlightedCell,
    nodeColors,
    recededColor,
    withSynapses: circuitDrawsSynapses(props.circuit.scale),
    onPositionlessPopulationsChange,
  });

  const handleCellClick = useCellClick(
    source.tree?.somas.populations ?? NO_POPULATIONS,
    props.population?.name,
    onPopulationClick,
    onSubjectCellClick
  );
  // Each ball on its cell's number in the scene, numbered through the populations in turn.
  const { tree } = source;
  const subjectName = props.population?.name;
  const balls = useMemo(() => {
    if (!locationMarkers || !tree) return undefined;
    const range = populationRanges(tree.somas.populations).find(({ name }) => name === subjectName);
    if (!range) return [];
    return locationMarkers.flatMap(({ key, nodeId, sectionId, offset, color }): SceneBall[] => {
      const cell = range.first + nodeId;
      return cell < range.end ? [{ key, cell, sonataId: sectionId, offset, color }] : [];
    });
  }, [locationMarkers, tree, subjectName]);
  return (
    <CircuitVizView
      {...props}
      entityId={props.circuit.id}
      source={source}
      onCellClick={onPopulationClick || onSubjectCellClick ? handleCellClick : undefined}
      balls={balls}
      onBallClick={onLocationClick}
      onBallHover={onLocationHover}
    />
  );
}

/** The view reads no entity fields, so it serves circuits and MEModels alike. */
type TCircuitVizViewProps = Omit<
  CircuitVizProps,
  | 'circuit'
  | 'population'
  | 'populations'
  | 'hiddenPopulations'
  | 'shownCells'
  | 'highlightedCell'
  | 'recededColor'
  | 'onPopulationClick'
  | 'onSubjectCellClick'
  | 'onPositionlessPopulationsChange'
  | 'nodeColors'
  | 'locationMarkers'
  | 'onLocationClick'
  | 'onLocationHover'
> & {
  source: SmallCircuitSource;
  /** The circuit or MEModel on show, which generated morphology locations are previewed on. */
  entityId: string;
  /** Whole-cell clicks, by the cell's number in the source's scene. */
  onCellClick?: (cell: number) => void;
  /** Balls on the scene's cells, in place of the form's locations. */
  balls?: readonly SceneBall[];
  onBallClick?: (key: number) => void;
  onBallHover?: (key: number | null) => void;
};

function CircuitVizView({
  showAxons = true,
  backgroundColor,
  showScalebar = true,
  spin,
  signals,
  overlays,
  voxels,
  overlaysInteractive = false,
  onOverlayTransform,
  highlightedOverlayId = null,
  neuronOpacity,
  electrodeRadius = DEFAULT_ELECTRODE_RADIUS,
  features,
  source,
  entityId,
  morphologyLocations,
  dendrogram = false,
  onZoomChange,
  spikes,
  onGlowAvailableChange,
  onEmptyClick,
  legendTarget,
  theme,
  onCellClick,
  defaultColor = DEFAULT_NEURON_COLOR,
  balls,
  onBallClick,
  onBallHover,
  debugTarget,
}: TCircuitVizViewProps) {
  const {
    tree,
    cellColors,
    hidden,
    locationCells,
    locationFirstCell,
    locationNodeCount,
    error,
    noPositions,
    unplaced,
    retry,
    synapses,
    anchor,
    download,
  } = source;
  const morphologies = useTreeMorphologies(tree, { axons: showAxons, hidden });
  const locationPreviews = useMorphologyLocationPreviews({
    config: morphologyLocations?.config,
    entityId,
    // The same single-morphology models the preview endpoint accepts.
    enabled: Boolean(morphologyLocations?.singleMorphology),
  });
  const openLocationBlock =
    morphologyLocations?.selectedRootElement === MORPHOLOGY_LOCATIONS_CONFIG_KEY
      ? readEntry(morphologyLocations.config, morphologyLocations.selectedEntry)
      : null;
  // Blocks the legend is hiding, by entry. Only the markers go: the legend still lists them.
  const [hiddenLocationBlocks, setHiddenLocationBlocks] =
    useState<ReadonlySet<string>>(EMPTY_LABELS);
  const toggleLocationBlock = useCallback(
    (entry: string) => setHiddenLocationBlocks((current) => toggled(current, entry)),
    []
  );
  // Explicit blocks are listed beside the generated ones, in config order, with their stored rows as the count.
  const locationDictionary = readLocationsDictionary(morphologyLocations?.config);
  const legendBlocks = useMemo(() => {
    const explicit = new Set<string>();
    const entries: string[] = [];
    const previewed = new Set(locationPreviews.entries);
    for (const [entry, block] of Object.entries(locationDictionary ?? {})) {
      const isExplicit = (block as { type?: unknown } | null)?.type === EXPLICIT_BLOCK_TYPE;
      if (isExplicit) explicit.add(entry);
      if (isExplicit || previewed.has(entry)) entries.push(entry);
    }
    const rows = collectLocations(locationDictionary).filter(({ entry }) => explicit.has(entry));
    return {
      entries,
      explicit,
      locations: [...rows, ...locationPreviews.locations],
    };
  }, [locationDictionary, locationPreviews.entries, locationPreviews.locations]);
  // Usage and sweep hints for the legend, from the same selection the preview request uses.
  const locationsConfig = morphologyLocations?.config;
  const scanSelection = useAtomValue(scanValueSelectionAtom);
  const groupCounts = useMemo(() => {
    // No usage hints until a group exists: in a new config every block is unused by design.
    const groups = (locationsConfig as Record<string, unknown> | null | undefined)?.synapse_groups;
    if (!hasSynapseGroups(locationsConfig) || Object.keys(groups as object).length === 0) {
      return undefined;
    }
    return new Map(
      legendBlocks.entries.map((entry) => [entry, groupsUsingBlock(locationsConfig, entry).length])
    );
  }, [locationsConfig, legendBlocks.entries]);
  const sweepsByEntry = useMemo(() => {
    const sweeps = new Map<string, ISweepDimension[]>();
    for (const [entry, block] of readGeneratedBlocks(locationDictionary)) {
      const dimensions = sweepDimensions(entry, block, scanSelection);
      if (dimensions.length > 0) sweeps.set(entry, dimensions);
    }
    return sweeps;
  }, [locationDictionary, scanSelection]);
  const visibleGeneratedLocations = useMemo(
    () =>
      hiddenLocationBlocks.size === 0
        ? locationPreviews.locations
        : locationPreviews.locations.filter(({ entry }) => !hiddenLocationBlocks.has(entry)),
    [locationPreviews.locations, hiddenLocationBlocks]
  );
  // A location is drawn only where the drawn tree has its section; one on the axon is not while axons are hidden.
  const drawnGeneratedLocations = useMemo(() => {
    const { data } = morphologies;
    if (!data?.trees || morphologies.loaded < morphologies.total) return undefined;
    const drawn = new Map<string, number>();
    for (const { entry, section_id: sonataId } of locationPreviews.locations) {
      const placed = locationCells.some((cell) => sectionNumbered(data, cell, sonataId) !== null);
      drawn.set(entry, (drawn.get(entry) ?? 0) + (placed ? 1 : 0));
    }
    return drawn;
  }, [morphologies, locationPreviews.locations, locationCells]);
  usePublishHiddenLocationNodes(locationCells, locationFirstCell, locationNodeCount);
  const { locations, markerEntries, hover, labels, moreLabels, pickMode, blockType } =
    useLocationSelection({
      ...morphologyLocations,
      cells: locationCells,
      firstCell: locationFirstCell,
      backgroundColor,
      generatedLocations: visibleGeneratedLocations,
      hiddenEntries: hiddenLocationBlocks,
    });
  // Every block of the config, to tell those added since the viewer opened from those it opened with.
  const configEntries = useMemo(() => Object.keys(locationDictionary ?? {}), [locationDictionary]);
  const {
    focus,
    showEntry,
    located: locatedEntries,
  } = useLocationFocus(configEntries, markerEntries, {
    onOpenBlock: morphologyLocations?.onOpenBlock,
    openEntry:
      morphologyLocations?.selectedRootElement === MORPHOLOGY_LOCATIONS_CONFIG_KEY
        ? morphologyLocations.selectedEntry
        : undefined,
  });
  // The legend's name: opens the block in the form, with no camera move.
  const onOpenBlock = morphologyLocations?.onOpenBlock;
  const openEntryInForm = useCallback(
    (entry: string) => onOpenBlock?.(MORPHOLOGY_LOCATIONS_CONFIG_KEY, entry),
    [onOpenBlock]
  );
  const focusedLocations = useMemo(
    () => (locations && focus ? { ...locations, focus } : locations),
    [locations, focus]
  );
  const hoveredEntry = hover?.entry;
  const hoveredUsedBy = useMemo(
    () =>
      hasSynapseGroups(locationsConfig) && hoveredEntry !== undefined
        ? groupsUsingBlock(locationsConfig, hoveredEntry)
        : undefined,
    [locationsConfig, hoveredEntry]
  );
  // A tap on a ball is told as its pick first, then as a click on the cell under it or on empty
  // space: the ball's own is then the only click. The next press forgets it, should none follow.
  const ballPicked = useRef(false);
  const ballsPicked = onBallClick !== undefined;
  const cellClick = useMemo(
    () =>
      onCellClick && ballsPicked
        ? (cell: number) => {
            if (ballPicked.current) ballPicked.current = false;
            else onCellClick(cell);
          }
        : onCellClick,
    [onCellClick, ballsPicked]
  );
  const emptyClick = useMemo(
    () =>
      onEmptyClick && ballsPicked
        ? () => {
            if (ballPicked.current) ballPicked.current = false;
            else onEmptyClick();
          }
        : onEmptyClick,
    [onEmptyClick, ballsPicked]
  );
  const ballLocations = useMemo((): ViewLocations | undefined => {
    if (!balls) return undefined;
    const keyOf = (hit: LocationHit | null) =>
      hit && 'marker' in hit ? balls[hit.marker]?.key : undefined;
    return {
      markers: balls,
      // The balls are not the markers the size setting is for: always at the automatic sizes.
      scale: 1,
      // A ball is there to be read and picked, not a place to add another.
      pickable: () => false,
      onPick: onBallClick
        ? (hit) => {
            const key = keyOf(hit);
            if (key === undefined) return;
            ballPicked.current = true;
            onBallClick(key);
          }
        : undefined,
      onHover: onBallHover ? (hit) => onBallHover(keyOf(hit) ?? null) : undefined,
    };
  }, [balls, onBallClick, onBallHover]);
  // Labels the legend is hiding. Held here because the legend names them and the viewer is handed what is left.
  const [hiddenSynapses, setHiddenSynapses] = useState<ReadonlySet<string>>(EMPTY_LABELS);
  const toggleSynapseLabel = useCallback(
    (label: string) => setHiddenSynapses((current) => toggled(current, label)),
    []
  );
  // Memoised: other groups are drawn again.
  const visibleSynapses = useMemo(
    () =>
      hiddenSynapses.size === 0
        ? synapses
        : synapses?.filter((group) => !hiddenSynapses.has(group.label)),
    [synapses, hiddenSynapses]
  );

  // Publish circuit centre so Add-electrode can seed origin_* in-view.
  usePublishAnchor(anchor);

  // A morphology that cannot be read leaves its cell a soma; only a scene where none could be read is worth covering.
  const unread = morphologies.total > 0 && morphologies.failed === morphologies.total;
  const loading = !error && !noPositions && (!tree || morphologies.loaded < morphologies.total);

  const legends = (
    <>
      <SynapseLegend
        groups={synapses}
        hidden={hiddenSynapses}
        onToggle={toggleSynapseLabel}
        theme={theme}
      />
      <GeneratedLocationsLegend
        entries={legendBlocks.entries}
        explicit={legendBlocks.explicit}
        locations={legendBlocks.locations}
        drawn={drawnGeneratedLocations}
        errors={locationPreviews.errors}
        pending={locationPreviews.pending}
        // As the markers have it, so each swatch matches its block's markers.
        openEntry={emphasizedLocationEntry(morphologyLocations ?? {})}
        backgroundColor={backgroundColor}
        hidden={hiddenLocationBlocks}
        onToggle={toggleLocationBlock}
        onFocus={showEntry}
        onOpen={morphologyLocations?.onOpenBlock ? openEntryInForm : undefined}
        focusable={locatedEntries}
        theme={theme}
        groupCounts={groupCounts}
        sweeps={sweepsByEntry}
      />
    </>
  );

  return (
    <div
      className="h-full w-full relative"
      onPointerDown={() => {
        ballPicked.current = false;
      }}
    >
      {tree && (
        <LazyCircuitCells
          somas={tree.somas}
          somaRadius={PLACEHOLDER_SOMA_RADIUS}
          somaOpacity={neuronOpacity}
          data={morphologies.data}
          follow
          crowding={false}
          dendrogram={dendrogram}
          cellColors={cellColors}
          defaultColor={defaultColor}
          cellHover={(source.hover ?? true) && (features?.cellHover ?? true)}
          // Not while a location is being placed: a tap meant for a neurite would also put another population on show,
          // recolouring the scene and swapping the nodes table under the user. The checklist still changes population.
          onCellClick={pickMode ? undefined : cellClick}
          electrodes={overlays}
          voxels={voxels}
          electrodeRadius={electrodeRadius}
          selectedElectrode={highlightedOverlayId}
          onElectrodeTransform={overlaysInteractive ? onOverlayTransform : undefined}
          locations={ballLocations ?? focusedLocations}
          synapses={visibleSynapses}
          spikes={spikes}
          onGlowAvailable={onGlowAvailableChange}
          onEmptyClick={emptyClick}
          backgroundColor={backgroundColor}
          showScalebar={showScalebar}
          spin={spin}
          signals={signals}
          onZoomChange={onZoomChange}
          debugTarget={debugTarget}
          debugLoad={{
            loaded: morphologies.loaded,
            failed: morphologies.failed,
            total: morphologies.total,
          }}
        />
      )}
      {legendTarget === undefined ? (
        <div className="pointer-events-none absolute top-3 right-3 z-10 flex flex-col items-stretch gap-2">
          {legends}
        </div>
      ) : (
        legendTarget && createPortal(legends, legendTarget)
      )}
      <MorphologyLocationLabels labels={labels} more={moreLabels} />
      <MorphologyLocationPopover
        hover={hover}
        pickMode={pickMode}
        blockType={blockType}
        usedBy={hoveredUsedBy}
      />
      {openLocationBlock && !isExplicitLocationsBlockType(openLocationBlock.type) && (
        <MorphologyLocationPreviewStatus
          pending={locationPreviews.pending.has(morphologyLocations?.selectedEntry ?? '')}
          error={locationPreviews.errors.get(morphologyLocations?.selectedEntry ?? '')}
        />
      )}
      {loading && (
        <VisualizationLoadingIndicator
          download={download}
          morphologies={{ loaded: morphologies.loaded, total: morphologies.total }}
        />
      )}
      {!error && (
        <UnplacedPopulationsNotice names={unplaced ?? NO_POPULATION_NAMES} onRetry={retry} />
      )}
      {!error && noPositions && <NoPositionsNotice />}
      {(error || unread) && (
        <div
          role="alert"
          className="absolute inset-0 flex flex-col items-center justify-center gap-2 px-4"
        >
          <details className="text-red-500">
            <summary>
              <strong>Couldn't load the visualization</strong>
            </summary>
            <div>{error?.message ?? 'The morphologies could not be read.'}</div>
          </details>
          {/* Of what the source failed at, only node files that could not be read are asked for again. */}
          {(!error || (retry !== undefined && (unplaced?.length ?? 0) > 0)) && (
            <button
              type="button"
              onClick={error ? retry : morphologies.retry}
              className="rounded-full bg-white px-3 py-1 text-sm text-primary-9 shadow-md ring-1 ring-black/5 hover:bg-neutral-100"
            >
              Try again
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** `set` with `key` added, or taken out if it was already there. */
function toggled(set: ReadonlySet<string>, key: string): ReadonlySet<string> {
  const next = new Set(set);
  if (!next.delete(key)) next.add(key);
  return next;
}

/**
 * Tells the form which nodes of the population locations are placed on carry no marker, so it can grey their rows out:
 * filtered out in the nodes table, without a morphology, or in a hidden population.
 */
function usePublishHiddenLocationNodes(
  drawn: readonly number[],
  firstCell: number,
  nodeCount: number
) {
  const setHiddenNodes = useSetAtom(hiddenLocationNodesAtom);
  useEffect(() => {
    const shown = new Set(drawn);
    const hidden = new Set<number>();
    for (let node = 0; node < nodeCount; node++) if (!shown.has(firstCell + node)) hidden.add(node);
    // Kept when unchanged, so the form does not render again for nothing.
    setHiddenNodes((previous) =>
      previous.size === hidden.size && [...hidden].every((id) => previous.has(id))
        ? previous
        : hidden
    );
  }, [drawn, firstCell, nodeCount, setHiddenNodes]);
  useEffect(() => () => setHiddenNodes(new Set()), [setHiddenNodes]);
}

type TMemodelVizProps = Omit<TCircuitVizViewProps, 'source' | 'onCellClick' | 'entityId'> & {
  memodelId: string;
};

/** A single MEModel on the small-circuit viewer, served from its cell morphology. */
export function MemodelVisualization({ memodelId, ...props }: TMemodelVizProps) {
  const source = useMemodelVisualizationSource({ memodelId });
  return <CircuitVizView {...props} entityId={memodelId} source={source} />;
}
