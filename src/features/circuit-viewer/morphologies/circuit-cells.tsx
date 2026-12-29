'use client';

import { isEqual } from 'es-toolkit';
import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';
import { ErrorBoundary } from 'react-error-boundary';

import {
  DEFAULT_SPIKE_AFTERGLOW_IN_SECONDS,
  DEFAULT_SPIKE_GLOW,
  DEFAULT_SPIKE_SPEED,
} from '@/features/circuit-viewer/spike-clock';
import { themeFromBackground } from '@/features/scan-config/components/color-by/contrast';
import { clampZoom } from '@/features/scan-config/components/zoom-slider/scale';
import { AxesGizmo } from '@/features/viewer-3d/chrome/axes-gizmo';
import { Scalebar } from '@/features/viewer-3d/chrome/scalebar';
import { StatusAction, StatusAlert, WheelHint } from '@/features/viewer-3d/chrome/status';
import { useWheelHint } from '@/features/viewer-3d/viewer-frame';
import { useLatest } from '@/ui/hooks/use-latest';
import { logError } from '@/utils/logger';

import { type ElectrodeTracker, trackElectrodes } from './electrodes';
import {
  type CreatedView,
  createCircuitView,
  type Fallback,
  type TierChoice,
} from './engine/create-view';
import { loadCrowding, loadMortonSorted } from './load/load-crowding';
import { trackPointer } from './pointer';

import type { CircuitViewerSignals } from '@/features/circuit-viewer/signals';
import type { ISpikeReplayBinding } from '@/features/circuit-viewer/types';
import type { CircuitDebugLoad } from './debug/detail-lines';
import type {
  CellColors,
  CircuitMorphologyData,
  CircuitMorphologyView,
  CircuitSomas,
  ElectrodeGroup,
  ElectrodeTransform,
  IVoxelLayer,
  LocationMarker,
  SynapseGroup,
  ViewLocations,
} from './types';

const CircuitDebug = dynamic(() => import('./debug/circuit-debug').then((m) => m.CircuitDebug), {
  ssr: false,
});

const NO_ELECTRODES: readonly ElectrodeGroup[] = [];
const NO_MARKERS: readonly LocationMarker[] = [];
const NO_SYNAPSES: readonly SynapseGroup[] = [];

export interface CircuitCellsProps {
  /** The cells as the page placed them. Memoise it: other somas are another scene, and their crowding worked out again. */
  somas: CircuitSomas;
  /** A soma's radius, µm. */
  somaRadius: number;
  /** How opaque the somas are, from 0 to 1. */
  somaOpacity?: number;
  /** The cells' morphologies, drawn in the somas' place; null draws the somas. */
  data: CircuitMorphologyData | null;
  /** Frame the view on every new `data`, as morphologies coming in one at a time want, until the user moves it. */
  follow?: boolean;
  /** Shade each soma by how crowded its neighbourhood is, as the somas view did. Off where the somas are never drawn alone. */
  crowding?: boolean;
  /** Morph the morphologies whose dendrograms were charted into those. */
  dendrogram?: boolean;
  /** Draw the axons' segments of the morphologies. */
  axons?: boolean;
  /** As the somas view takes them: a palette and each cell's column of it. */
  cellColors: CellColors;
  /** What a morphology with no colour of its own is drawn in; such a soma runs along the somas view's ramp. */
  defaultColor: string;
  /** Highlight the cell the pointer is over. */
  cellHover?: boolean;
  /** Called with the cell that is clicked. */
  onCellClick?: (cell: number) => void;
  /** Called on a click on none, nor on an electrode. */
  onEmptyClick?: () => void;
  /** Electrode arrays drawn in front of the cells, in the colours the host gives them. */
  electrodes?: readonly ElectrodeGroup[];
  /** Boxes of a field, drawn through the cells and under the electrodes. */
  voxels?: IVoxelLayer | null;
  /** A contact's radius, in µm. */
  electrodeRadius: number;
  /** The array the form has selected, drawn larger and lighter. */
  selectedElectrode?: string | null;
  /** Told where an array was moved or turned to with the pointer; without it the arrays stay put. */
  onElectrodeTransform?: (transform: ElectrodeTransform) => void;
  /** Morphology locations: their markers, and what the pointer is over and clicks of them and of the sections. */
  locations?: ViewLocations;
  /** Synapses on the cells, a colour a group. Memoise them: other groups are drawn again. */
  synapses?: readonly SynapseGroup[];
  /** Spikes to replay over the cells, and the transport driving them, as the somas view takes them and with its defaults. */
  spikes?: ISpikeReplayBinding;
  backgroundColor: string;
  showScalebar: boolean;
  spin?: boolean;
  /** The circuit viewer's bus, on which this view answers the camera reset, the snapshot, the zoom and the nudge. */
  signals: CircuitViewerSignals;
  /** Told the view's zoom whenever it changes, 1 as a reset frames it. */
  onZoomChange?: (zoom: number) => void;
  /** Told whether morphologies in view are left out for the budget, their somas alone drawn, whenever the view changes. */
  onLeftOut?: (leftOut: boolean) => void;
  /** Told why WebGL 2 draws the view where WebGPU was asked for, null where it was not, whenever a view is made. */
  onFallback?: (fallback: Fallback | null) => void;
  /** Told whether spiking cells can give off light here: drawn as morphologies, on WebGPU. */
  onGlowAvailable?: (available: boolean) => void;
  debugTarget?: HTMLElement | null;
  /** How the host's morphologies are coming in, for the Debug menu. */
  debugLoad?: CircuitDebugLoad;
}

/** Up to this many somas are put in their Morton order on the page: a worker would take longer to start. */
const SORTED_HERE_CELLS = 100_000;
/** After this many lost graphics, the view is not made again. */
const MOST_LOSSES = 3;

type TDrawn = { viewer: CircuitMorphologyView; somas: CircuitSomas };

function grows(drawn: TDrawn | null, viewer: CircuitMorphologyView, somas: CircuitSomas): boolean {
  return (
    drawn?.viewer === viewer &&
    drawn.somas !== somas &&
    Boolean(drawn.somas.missing) &&
    isEqual(drawn.somas.populations, somas.populations)
  );
}

/**
 * A circuit's cells in one three.js view: the somas as the page placed them, and their morphologies in their place
 * once they are in, the camera, the colours and the replay kept from one to the other.
 */
export function CircuitCells({
  somas,
  somaRadius,
  somaOpacity = 1,
  data,
  follow = false,
  crowding = true,
  dendrogram = false,
  axons = true,
  cellColors,
  defaultColor,
  cellHover = false,
  onCellClick,
  onEmptyClick,
  electrodes = NO_ELECTRODES,
  voxels = null,
  electrodeRadius,
  selectedElectrode = null,
  onElectrodeTransform,
  locations,
  synapses = NO_SYNAPSES,
  spikes,
  backgroundColor,
  showScalebar,
  spin = false,
  signals,
  onZoomChange,
  onLeftOut,
  onFallback,
  onGlowAvailable,
  debugTarget,
  debugLoad,
}: CircuitCellsProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  /** What the view is made for: a new one, made again once the graphics give out, on WebGL 2 after WebGPU. */
  const [making, setMaking] = useState<{ choice: TierChoice }>({ choice: 'auto' });
  const [created, setCreated] = useState<CreatedView | null>(null);
  const losses = useRef(0);
  const [gaveUp, setGaveUp] = useState(false);
  const viewer = created?.view ?? null;
  const theme = themeFromBackground(backgroundColor);
  const wheelHint = useWheelHint(viewer);
  const fellBack = useLatest(onFallback);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let made: CreatedView | null = null;
    // Let go of while the device is asked for, no view is made in the host, which the next one has.
    const gone = new AbortController();
    const take = (view: CreatedView) => {
      if (gone.signal.aborted) {
        view.view.dispose();
        return;
      }
      made = view;
      setCreated(view);
      fellBack.current?.(view.fallback);
    };
    const view = createCircuitView(
      host,
      making.choice,
      () => {
        if (gone.signal.aborted) return;
        losses.current += 1;
        if (losses.current > MOST_LOSSES) {
          logError(`The circuit view lost its graphics ${losses.current} times, not made again`);
          setGaveUp(true);
          return;
        }
        setMaking((was) => ({ ...was }));
      },
      gone.signal
    );
    if (view instanceof Promise) {
      view.then(take, (e: unknown) => {
        if (!gone.signal.aborted) logError('Could not make the circuit view', e);
      });
    } else take(view);
    return () => {
      gone.abort();
      setCreated(null);
      made?.view.dispose();
    };
  }, [making, fellBack]);

  // In this order: the default colour and the radius before the somas, so that these are painted and bounded once; the
  // crowding's worker set going before the somas are drawn, half crowded until it is done; the somas with the colours
  // they come with, painted once where both change; the morphologies over them, framed with the axons as drawn.
  const colors = useLatest(cellColors);
  const crowded = useLatest(crowding);
  const drawn = useRef<TDrawn | null>(null);
  useEffect(() => viewer?.setDark(theme.isDark), [viewer, theme.isDark]);
  useEffect(() => viewer?.setDefaultColor(defaultColor), [viewer, defaultColor]);
  useEffect(() => viewer?.setSomaRadius(somaRadius), [viewer, somaRadius]);
  useEffect(() => {
    if (!viewer || !crowding || grows(drawn.current, viewer, somas)) return;
    const controller = new AbortController();
    loadCrowding(somas.positions, controller.signal).then(
      (crowding) => {
        if (!controller.signal.aborted) viewer.setCrowding(somas, crowding);
      },
      (e: unknown) => {
        // The somas stay half crowded.
        if (!controller.signal.aborted) logError('Could not work out how crowded the somas are', e);
      }
    );
    return () => controller.abort();
  }, [viewer, somas, crowding]);
  useEffect(() => {
    if (!viewer) return;
    const controller = new AbortController();
    const { signal } = controller;
    if (grows(drawn.current, viewer, somas)) {
      Promise.all([
        loadMortonSorted(somas.positions, signal),
        crowded.current ? loadCrowding(somas.positions, signal) : null,
      ])
        .then(([sorted, crowding]) => {
          if (!signal.aborted) viewer.growSomas(somas, sorted, crowding);
        })
        .catch((e: unknown) => {
          if (signal.aborted) return;
          logError('Could not add the somas that came in', e);
          viewer.setSomas(somas, colors.current);
        })
        .then(() => {
          if (!signal.aborted) drawn.current = { viewer, somas };
        });
      return () => controller.abort();
    }
    // Cut into pieces once their Morton order is worked out off the page, where there are enough to take a while.
    const ordered =
      somas.positions.length / 3 - (somas.missing ?? 0) > SORTED_HERE_CELLS
        ? loadMortonSorted(somas.positions, signal)
        : undefined;
    viewer.setSomas(somas, colors.current, ordered);
    drawn.current = { viewer, somas };
    return () => controller.abort();
  }, [viewer, somas, colors, crowded]);
  useEffect(() => viewer?.setCellColors(cellColors), [viewer, cellColors]);
  const following = useLatest(follow);
  useEffect(() => viewer?.setAxons(axons), [viewer, axons]);
  useEffect(() => viewer?.setData(data, following.current), [viewer, data, following]);
  useEffect(() => viewer?.setSomaOpacity(somaOpacity), [viewer, somaOpacity]);
  useEffect(() => viewer?.setElectrodeRadius(electrodeRadius), [viewer, electrodeRadius]);
  useEffect(() => viewer?.setSynapses(synapses), [viewer, synapses]);
  useEffect(() => viewer?.setDendrogram(dendrogram), [viewer, dendrogram]);
  useEffect(() => viewer?.setSpin(spin), [viewer, spin]);

  // Heard before the spikes are handed over, so that the host learns of the replay starting again with them.
  const timeChanged = useLatest(spikes?.onTimeChange);
  const playingChanged = useLatest(spikes?.onPlayingChange);
  useEffect(
    () => viewer?.onSpikeTime((time) => timeChanged.current?.(time)),
    [viewer, timeChanged]
  );
  useEffect(
    () => viewer?.onSpikesPlaying((playing) => playingChanged.current?.(playing)),
    [viewer, playingChanged]
  );
  const {
    data: spikeData,
    timeInMs,
    timeCursor,
    playing = false,
    speed = DEFAULT_SPIKE_SPEED,
    afterglowInSeconds = DEFAULT_SPIKE_AFTERGLOW_IN_SECONDS,
    glow = DEFAULT_SPIKE_GLOW,
  } = spikes ?? {};
  useEffect(() => viewer?.setSpikes(spikeData ?? null), [viewer, spikeData]);
  useEffect(() => viewer?.setSpikeSpeed(speed), [viewer, speed]);
  useEffect(() => viewer?.setSpikeAfterglow(afterglowInSeconds), [viewer, afterglowInSeconds]);
  useEffect(() => viewer?.setSpikeGlow(glow), [viewer, glow]);
  useEffect(() => {
    if (timeInMs !== undefined) viewer?.seekSpikes(timeInMs);
  }, [viewer, timeInMs]);
  useEffect(() => viewer?.setSpikesPlaying(playing), [viewer, playing]);
  useEffect(() => {
    if (!viewer || !timeCursor || !spikeData) return;
    const unsubscribe = timeCursor.subscribe((t) => {
      if (t !== null) viewer.seekSpikes(t);
    });
    return unsubscribe;
  }, [viewer, timeCursor, spikeData]);

  const [electrodeTracker, setElectrodeTracker] = useState<ElectrodeTracker | null>(null);
  const transformed = useLatest(onElectrodeTransform);
  const movable = onElectrodeTransform !== undefined;
  useEffect(() => {
    const host = hostRef.current;
    if (!viewer || !host) return;
    const tracker = trackElectrodes(
      host,
      viewer,
      movable ? (transform) => transformed.current?.(transform) : undefined
    );
    setElectrodeTracker(tracker);
    return () => {
      setElectrodeTracker(null);
      tracker.stop();
    };
  }, [viewer, movable, transformed]);
  useEffect(
    () => electrodeTracker?.show(electrodes, selectedElectrode),
    [electrodeTracker, electrodes, selectedElectrode]
  );

  useEffect(() => viewer?.setVoxels(voxels), [viewer, voxels]);

  const markers = locations?.markers ?? NO_MARKERS;
  const markerRadius = locations?.radius;
  useEffect(() => viewer?.setLocationMarkers(markers), [viewer, markers]);
  useEffect(() => {
    if (markerRadius !== undefined) viewer?.setLocationMarkerRadius(markerRadius);
  }, [viewer, markerRadius]);
  const markersOnScreen = useLatest(locations?.onMarkersOnScreen);
  const labelled = locations?.onMarkersOnScreen !== undefined;
  useEffect(() => {
    if (!viewer || !labelled) return;
    return viewer.onMarkersOnScreen((onScreen) => markersOnScreen.current?.(onScreen));
  }, [viewer, labelled, markersOnScreen]);

  const clicked = useLatest(onCellClick);
  const clickable = onCellClick !== undefined;
  const clickedEmpty = useLatest(onEmptyClick);
  const emptyHeard = onEmptyClick !== undefined;
  const located = useLatest(locations);
  const previewing = locations?.onHover !== undefined;
  const picking = locations?.onPick !== undefined;
  useEffect(() => {
    const host = hostRef.current;
    if (!viewer || !host || !(cellHover || clickable || emptyHeard || previewing || picking))
      return;
    return trackPointer(host, viewer, {
      hover: cellHover,
      onClick: clickable ? (cell) => clicked.current?.(cell) : undefined,
      onEmptyClick: emptyHeard ? () => clickedEmpty.current?.() : undefined,
      // An electrode the pointer can take hold of is what it rests on, not the cell behind.
      taken: movable ? (x, y) => viewer.electrodeAt(x, y) !== null : undefined,
      locations:
        previewing || picking
          ? {
              onHover: previewing ? (hit) => located.current?.onHover?.(hit) : undefined,
              onPick: picking ? (hit) => located.current?.onPick?.(hit) : undefined,
              pickable: (spot) => located.current?.pickable(spot) ?? false,
            }
          : undefined,
    });
  }, [
    viewer,
    cellHover,
    clickable,
    clicked,
    emptyHeard,
    clickedEmpty,
    movable,
    previewing,
    picking,
    located,
  ]);

  const leftOutChanged = useLatest(onLeftOut);
  useEffect(
    () => viewer?.onDetail((detail) => leftOutChanged.current?.((detail?.leftOut ?? 0) > 0)),
    [viewer, leftOutChanged]
  );

  const glowHeard = useLatest(onGlowAvailable);
  const glowAvailable = created?.tier === 'webgpu' && data != null;
  useEffect(() => glowHeard.current?.(glowAvailable), [glowHeard, glowAvailable]);
  // Gone, it draws no glow.
  useEffect(() => () => glowHeard.current?.(false), [glowHeard]);

  const zoomChanged = useLatest(onZoomChange);
  const zoomHeard = onZoomChange !== undefined;
  useEffect(() => {
    if (!viewer || !zoomHeard) return;
    // At once too: the view may have been zoomed while nothing listened.
    zoomChanged.current?.(viewer.zoom);
    return viewer.onPixelScaleChange(() => zoomChanged.current?.(viewer.zoom));
  }, [viewer, zoomChanged, zoomHeard]);

  useEffect(() => {
    if (!viewer) return;
    const offReset = signals.cameraReset.register(() => viewer.resetView());
    const offSnapshot = signals.snapshot.register(() => viewer.snapshot());
    const offZoom = signals.setZoom.register((zoom) => viewer.setZoom(clampZoom(zoom)));
    const offNudge = signals.nudgeMorphology.register(() => viewer.nudge());
    return () => {
      offReset();
      offSnapshot();
      offZoom();
      offNudge();
    };
  }, [viewer, signals]);

  return (
    <div className="absolute inset-0" data-testid="circuit-cells">
      <div className="absolute inset-0" ref={hostRef} />
      {gaveUp && (
        <StatusAlert
          title="The graphics were reset"
          message="The browser has not given them back. Reload the page to view the circuit again."
          theme={theme}
        >
          <StatusAction onClick={() => window.location.reload()}>Reload the page</StatusAction>
        </StatusAlert>
      )}
      {viewer && !gaveUp && (
        <div className="pointer-events-none absolute inset-0">
          {showScalebar && <Scalebar viewer={viewer} color={theme.foreground} />}
          <AxesGizmo viewer={viewer} ring={theme.foreground} />
          <WheelHint visible={wheelHint} theme={theme} />
        </div>
      )}
      {/* Whatever the view: it stays open while another is made for the renderer it asked for. */}
      {debugTarget && !gaveUp && (
        <ErrorBoundary fallback={null}>
          <CircuitDebug
            target={debugTarget}
            created={created}
            choice={making.choice}
            onChoice={(choice) => setMaking((was) => (was.choice === choice ? was : { choice }))}
            cells={somas.positions.length / 3}
            load={debugLoad}
            theme={theme}
          />
        </ErrorBoundary>
      )}
    </div>
  );
}
