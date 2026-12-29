import React from 'react';

import { cellColorsOf, pointingOut } from '@/features/circuit-viewer/morphologies/cell-colors';
import { LazyCircuitCells } from '@/features/circuit-viewer/morphologies/lazy-circuit-cells';
import { preloadCircuitCells } from '@/features/circuit-viewer/morphologies/load-circuit-cells';
import { MorphologiesStatus } from '@/features/circuit-viewer/morphologies/load-status';
import { MorphologiesLoadStatus } from '@/features/circuit-viewer/morphologies/types';
import { useCellClick } from '@/features/circuit-viewer/morphologies/use-cell-click';
import {
  type PackFile,
  useCircuitMorphologies,
} from '@/features/circuit-viewer/morphologies/use-circuit-morphologies';
import { themeFromBackground } from '@/features/scan-config/components/color-by/contrast';
import { DEFAULT_NEURON_COLOR } from '@/features/scan-config/components/color-by/palette';
import {
  DEFAULT_ELECTRODE_RADIUS,
  DEFAULT_SOMA_SIZE_SCALE,
} from '@/features/scan-config/components/color-by/use-viewer-config';
import { usePublishAnchor } from '@/features/scan-config/components/model-preview/circuit-scene-anchor';
import { usePlacedScene } from '@/features/scan-config/components/model-preview/use-placed-scene';
import { NoPositionsNotice } from '@/features/scan-config/components/shared/no-positions-notice';
import { UnplacedPopulationsNotice } from '@/features/scan-config/components/shared/unplaced-populations-notice';
import { VisualizationLoadingIndicator } from '@/features/scan-config/components/shared/visualization-loading-indicator';
import { cn } from '@/utils/css-class';

import { useSomaRadius } from './hooks';

import type {
  CircuitCellsHostProps,
  CircuitViewerHostProps,
} from '@/features/circuit-viewer/host-props';
import type { Fallback } from '@/features/circuit-viewer/morphologies/engine/create-view';
import type { CircuitRepresentation } from '@/features/scan-config/components/color-by/types';

import styles from './large-circuit-preview.module.css';

export interface LargeCircuitPreviewProps extends CircuitViewerHostProps, CircuitCellsHostProps {
  className?: string;
  /** Multiplier on the per-species soma radius. */
  somaSizeScale?: number;
  /** The circuit's pack, where Bluenaas has it ready; the cells stay somas without it. */
  pack?: PackFile | null;
  /** Frame the view on the morphologies as they come, until the user moves it. */
  followMorphologies?: boolean;
  /**
   * What each cell is drawn as. The morphologies are loaded first, with the
   * somas on show until they are in.
   */
  representation?: CircuitRepresentation;
  /**
   * Called with `morphologies` to try them again once they could not be shown.
   * Absent where the circuit is not offered as morphologies.
   */
  onRepresentationChange?: (representation: CircuitRepresentation) => void;
  /** Called where the morphologies asked for cannot be shown, none of them drawn. */
  onMorphologiesStopped?: () => void;
  /** Where the morphologies' status goes, clear of the host's chrome. Top-centre when omitted. */
  statusPlace?: React.CSSProperties;
}

export function LargeCircuitPreview({
  className,
  circuit,
  population,
  populations,
  hiddenPopulations,
  shownCells,
  highlightedCell,
  onSubjectCellClick,
  nodeColors,
  defaultColor = DEFAULT_NEURON_COLOR,
  uncolouredCells,
  recededColor,
  onPopulationClick,
  onPositionlessPopulationsChange,
  backgroundColor,
  showScalebar = true,
  spin,
  signals,
  onZoomChange,
  overlays,
  voxels,
  overlaysInteractive = false,
  onOverlayTransform,
  highlightedOverlayId = null,
  neuronOpacity,
  somaSizeScale = DEFAULT_SOMA_SIZE_SCALE,
  pack = null,
  showAxons,
  followMorphologies = false,
  representation = 'somas',
  onRepresentationChange,
  onMorphologiesStopped,
  statusPlace,
  electrodeRadius = DEFAULT_ELECTRODE_RADIUS,
  features,
  spikes,
  onGlowAvailableChange,
  onEmptyClick,
  debugTarget,
}: LargeCircuitPreviewProps) {
  const speciesRadius = useSomaRadius(circuit);
  const somaRadius = speciesRadius * somaSizeScale;
  // Somas only: positions are all that is read, for every population at once,
  // and they are kept across selection changes, so selecting a population
  // recolours the somas in place and the camera stays where the user left it.
  const {
    placed,
    download,
    anchor,
    hidden,
    hasContext,
    error,
    noPositions,
    unplaced,
    retry,
    somas,
    receded,
  } = usePlacedScene({
    circuit,
    population,
    populations,
    hiddenPopulations,
    recededColor,
    onPositionlessPopulationsChange,
  });
  const subjectName = population?.name;

  React.useEffect(preloadCircuitCells, []);

  usePublishAnchor(anchor);

  const handleCellClick = useCellClick(
    somas.populations,
    subjectName,
    onPopulationClick,
    onSubjectCellClick
  );
  // Only offered when there is something to select.
  const canPickPopulation =
    (onPopulationClick !== undefined && hasContext) || onSubjectCellClick !== undefined;

  const wantsMorphologies = representation === 'morphologies';
  const drawable = placed.length > 0 && !error;
  // The cells are numbered through `placed`, as `positions` and `cellColors`
  // are, so a morphology's cell is the soma of the same index.
  // By its fields: the status asked again is the same pack.
  const { size: packSize, sha256: packSha256 } = pack ?? {};
  const complete = drawable && !somas.missing;
  const morphologiesSource = React.useMemo(
    () =>
      wantsMorphologies && complete && packSize !== undefined && packSha256 !== undefined
        ? {
            circuitId: circuit.id,
            ...somas,
            somaRadius: speciesRadius,
            pack: { size: packSize, sha256: packSha256 },
          }
        : null,
    [wantsMorphologies, complete, circuit.id, somas, speciesRadius, packSize, packSha256]
  );
  const morphologies = useCircuitMorphologies(morphologiesSource, () => onMorphologiesStopped?.());
  const shown =
    morphologies.load.status === MorphologiesLoadStatus.Ready ? morphologies.load.data : null;
  const [leftOut, setLeftOut] = React.useState(false);
  const [fallback, setFallback] = React.useState<Fallback | null>(null);

  // `null`, the soma's own colour, leaves it to the viewer's ramp, where a
  // colour of ours would flatten an uncoloured cloud to a single hue. A host
  // that asks for that says so with `uncolouredCells`.
  // Only while a cell is pointed out, so the background alone repaints no more than before.
  const pointed = pointingOut(highlightedCell, shown !== null, recededColor);
  const { fadedColor } = pointed;
  const cellColors = React.useMemo(
    () =>
      cellColorsOf({
        populations: somas.populations,
        subject: subjectName,
        nodeColors,
        own: uncolouredCells ?? null,
        receded: receded ?? uncolouredCells,
        hidden,
        shownCells,
        highlightedCell,
        fadedColor,
      }),
    [
      somas.populations,
      subjectName,
      nodeColors,
      uncolouredCells,
      receded,
      hidden,
      shownCells,
      highlightedCell,
      fadedColor,
    ]
  );

  return (
    <div className={cn(className, 'relative h-full w-full', styles.largeCircuitPreview)}>
      {placed.length === 0 && !error && !noPositions && (
        <VisualizationLoadingIndicator download={download} />
      )}
      {!error && noPositions && <NoPositionsNotice />}
      {error && (
        <div className={styles.error}>
          <h2>
            Unable to load circuit <strong>{circuit.name}</strong>!
          </h2>
          <p>{error.message}</p>
          {unplaced.length > 0 && (
            <button
              type="button"
              onClick={retry}
              className="mt-2 cursor-pointer rounded-full bg-white px-3 py-1 text-sm text-primary-9 shadow-md ring-1 ring-black/5"
            >
              Try again
            </button>
          )}
        </div>
      )}
      {!error && <UnplacedPopulationsNotice names={unplaced} onRetry={retry} />}
      {drawable && (
        <LazyCircuitCells
          somas={somas}
          somaRadius={somaRadius}
          somaOpacity={neuronOpacity}
          data={shown}
          follow={followMorphologies}
          axons={showAxons}
          cellColors={cellColors}
          defaultColor={defaultColor}
          cellHover={pointed.hover && (features?.cellHover ?? true)}
          onCellClick={canPickPopulation ? handleCellClick : undefined}
          electrodes={overlays}
          voxels={voxels}
          electrodeRadius={electrodeRadius}
          selectedElectrode={highlightedOverlayId}
          onElectrodeTransform={overlaysInteractive ? onOverlayTransform : undefined}
          spikes={spikes}
          onGlowAvailable={onGlowAvailableChange}
          onEmptyClick={onEmptyClick}
          backgroundColor={backgroundColor}
          showScalebar={showScalebar}
          spin={spin}
          signals={signals}
          onZoomChange={onZoomChange}
          onLeftOut={setLeftOut}
          onFallback={setFallback}
          debugTarget={debugTarget}
          debugLoad={{ pack, load: morphologies.load, stopped: morphologies.stopped }}
        />
      )}
      <MorphologiesStatus
        load={morphologies.load}
        // Why they could not be shown is nothing to say where they are no longer offered.
        stopped={onRepresentationChange ? morphologies.stopped : null}
        leftOut={leftOut}
        fallback={fallback}
        theme={themeFromBackground(backgroundColor)}
        place={statusPlace}
        // Loaded again where the morphologies are still asked for; asked for again where the host went back to somas.
        onRetry={() =>
          wantsMorphologies ? morphologies.retry() : onRepresentationChange?.('morphologies')
        }
        onDismiss={morphologies.dismiss}
        onFallbackDismiss={() => setFallback(null)}
      />
    </div>
  );
}
