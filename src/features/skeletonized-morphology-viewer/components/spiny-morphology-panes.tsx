'use client';

import dynamic from 'next/dynamic';
import { useDeferredValue, useState } from 'react';
import { createPortal } from 'react-dom';
import { ErrorBoundary } from 'react-error-boundary';
import { match, P } from 'ts-pattern';

import { MorphologyPackState } from '@/api/small-scale-simulator/circuit/morphology-pack';
import { ShutPaneBar } from '@/features/circuit-viewer/pane-resize-handle';
import {
  type ResultsSidePanel,
  useResultsSidePanel,
} from '@/features/scan-config/components/shared/results-layout';
import {
  OpenPanelButton,
  PANEL_FLOORS,
  PaneSpinner,
  StackedPanes,
} from '@/features/spike-viewer/spike-statistics/stacked-panes';
import { StackedSplit } from '@/features/spike-viewer/types';
import { logError } from '@/utils/logger';

import { CameraMove, ColourBy } from '../helpers';
import { usePackBuildSeconds, usePalette, useSpinyMorphology, useSpinyPackStatus } from '../hooks';
import { expectedPackSeconds, packNote, packWait } from '../pack-note';
import { useViewSettings } from '../use-view-settings';
import { ArborsPane } from './arbors-pane';
import { PackProgress } from './pack-progress';
import { ArborsSkeleton, SelectionSkeleton } from './pack-skeletons';
import { SelectionStatistics } from './selection-statistics';
import { StatisticsPane } from './statistics-pane';

import type { ReactNode } from 'react';
import type {
  TCameraMove,
  TColourBy,
  TSelect,
  TSelection,
  TSpinyMorphology,
  TVisibility,
} from '../types';

const SpinyView = dynamic(() => import('./spiny-view'), {
  ssr: false,
  loading: () => <PaneSpinner />,
});

const NOTHING_SELECTED: TSelection = { arbor: null, section: null, spine: null };
const SHOW_ALL: TVisibility = {
  hiddenTypes: [],
  hiddenArbors: [],
  hiddenSpineTypes: [],
  onlySelected: false,
};
const FILE_TITLES = ['Arbors', 'Selection'] as const;
const SPINE_HINTS = {
  open: 'Click a spine in the 3D view, or pick one of a section, to see its details',
  shut: 'Pick a section and one of its spines to see its details',
} as const;
const PANEL_TITLES = ['3D View', 'Statistics'] as const;

function Note({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center px-6 text-center text-sm text-neutral-4">
      {children}
    </div>
  );
}

/** Whether the 3D view is up: from the end of the panel's slide until it closes, which frees its GPU memory. */
function useViewMount(sidePanel: ResultsSidePanel | null): boolean {
  const open = Boolean(sidePanel?.open);
  const [mounted, setMounted] = useState(false);
  const next = open && (mounted || !sidePanel?.sliding);
  if (next !== mounted) setMounted(next);
  return next;
}

/** The panel's 3D view over its statistics, and the bars the columns shut into. */
function PanelPortals({
  sidePanel,
  view,
  statistics,
}: {
  sidePanel: ResultsSidePanel;
  view: ReactNode;
  statistics: ReactNode;
}) {
  return (
    <>
      {sidePanel.open &&
        sidePanel.target &&
        createPortal(
          <StackedPanes
            split={StackedSplit.Panel}
            floors={PANEL_FLOORS}
            top={{ title: PANEL_TITLES[0], keepsSize: true, content: view }}
            bottom={{ title: PANEL_TITLES[1], boxClassName: 'p-3', content: statistics }}
          />,
          sidePanel.target
        )}
      {sidePanel.fileStrip &&
        createPortal(
          <ShutPaneBar upright title={FILE_TITLES} onOpen={sidePanel.openColumns} />,
          sidePanel.fileStrip
        )}
      {sidePanel.panelStrip &&
        createPortal(
          <ShutPaneBar upright title={PANEL_TITLES} onOpen={sidePanel.openColumns} />,
          sidePanel.panelStrip
        )}
    </>
  );
}

/** A skeletonized morphology with spines: its arbors over the selection's statistics, and the 3D view in the side panel. */
export function SpinyMorphologyPanes({
  morphologyId,
  sourceBytes,
  meshId,
  entityCard,
}: {
  morphologyId: string;
  /** The size of its morphology-with-spines file, which the pack takes a time to build in proportion to. */
  sourceBytes: number | null;
  /** The EM mesh it was skeletonized from, where the run says. */
  meshId: string | null;
  /** Stands in for the statistics where the morphology can't be shown. */
  entityCard: ReactNode;
}) {
  const sidePanel = useResultsSidePanel();
  const status = useSpinyPackStatus(morphologyId);
  const { data: morphology, isError } = useSpinyMorphology(morphologyId, status);
  const buildSeconds = usePackBuildSeconds(morphologyId);
  const [picked, setPicked] = useState<{ selection: TSelection; camera: TCameraMove }>({
    selection: NOTHING_SELECTED,
    camera: CameraMove.Fly,
  });
  const { selection } = picked;
  const select: TSelect = (next, camera = CameraMove.Fly) => setPicked({ selection: next, camera });
  const [colourBy, setColourBy] = useState<TColourBy>(ColourBy.Type);
  const [visibility, setVisibility] = useState<TVisibility>(SHOW_ALL);
  const [spinChoice, setSpinChoice] = useState({ on: true });
  const [spinning, setSpinning] = useState(true);
  const { settings, update } = useViewSettings();
  const colours = usePalette(settings.dark);
  // The list and the charts follow a drag in the colour picker as fast as they can.
  const { neurites, arbors: arborColours, spineTypes } = useDeferredValue(colours.palette);
  const palette = { neurites, arbors: arborColours, spineTypes };
  const note = isError ? "Couldn't read the morphology" : packNote(status);
  const wait =
    status?.state === MorphologyPackState.Building
      ? packWait(status, buildSeconds, expectedPackSeconds(sourceBytes))
      : null;
  const unshowable = note !== null;
  const ready = status?.state === MorphologyPackState.Ready ? status : null;
  const panelOpen = Boolean(sidePanel?.open);
  const viewMounted = useViewMount(sidePanel);
  const progress = wait && <PackProgress wait={wait} />;
  const pane = (show: (m: TSpinyMorphology) => ReactNode, waiting: ReactNode = null) =>
    match({ note, wait, morphology })
      .with({ note: P.string }, ({ note: text }) => <Note>{text}</Note>)
      .with({ wait: P.nonNullable }, () => waiting)
      .with({ morphology: P.nonNullable }, ({ morphology: m }) => show(m))
      .otherwise(() => <PaneSpinner />);

  const arbors = pane(
    (m) => (
      <ArborsPane
        morphology={m}
        selection={selection}
        colourBy={colourBy}
        palette={palette}
        onSelect={select}
      />
    ),
    // The wait shows once, in the 3D view where the panel is open, else over the arbors.
    <ArborsSkeleton over={!panelOpen && progress} />
  );

  const view = pane(
    (m) =>
      match({ ready, viewMounted })
        .with({ ready: P.nonNullable, viewMounted: true }, ({ ready: pack }) => (
          <ErrorBoundary
            key={pack.sha256}
            fallback={<Note>Couldn't show the 3D view</Note>}
            onError={(e) => logError('The 3D view of the spiny morphology failed', e)}
          >
            <SpinyView
              morphologyId={morphologyId}
              morphology={m}
              pack={pack}
              meshId={meshId}
              selection={selection}
              camera={picked.camera}
              onSelect={select}
              colourBy={colourBy}
              onColourBy={setColourBy}
              colours={colours}
              settings={settings}
              update={update}
              visibility={visibility}
              onVisibility={setVisibility}
              spineSpin={spinChoice}
              onSpineSpin={setSpinning}
            />
          </ErrorBoundary>
        ))
        .otherwise(() => <PaneSpinner />),
    progress
  );

  const selected = unshowable
    ? entityCard
    : pane(
        (m) => (
          <SelectionStatistics
            morphology={m}
            selection={selection}
            colourBy={colourBy}
            palette={palette}
            hint={SPINE_HINTS[panelOpen ? 'open' : 'shut']}
            spin={panelOpen ? { value: spinning, onChange: (on) => setSpinChoice({ on }) } : null}
            onCloseSpine={() => select({ ...selection, spine: null }, CameraMove.Stay)}
          />
        ),
        <SelectionSkeleton />
      );

  const statistics = pane((m) => (
    <StatisticsPane
      morphology={m}
      selection={selection}
      colourBy={colourBy}
      palette={palette}
      onSelect={select}
    />
  ));

  return (
    <>
      <StackedPanes
        split={StackedSplit.File}
        top={{
          title: FILE_TITLES[0],
          boxClassName: 'p-3',
          content: (
            <>
              {!unshowable && sidePanel && !panelOpen && ready && (
                <div className="flex shrink-0 justify-end pb-2">
                  <OpenPanelButton titles={PANEL_TITLES} onOpen={() => sidePanel.setOpen(true)} />
                </div>
              )}
              {arbors}
            </>
          ),
        }}
        bottom={{
          title: FILE_TITLES[1],
          boxClassName: 'overflow-y-auto p-3',
          content: (
            <div className="flex min-h-full flex-col" data-testid="spiny-selection-pane">
              {selected}
            </div>
          ),
        }}
      />
      {sidePanel && <PanelPortals sidePanel={sidePanel} view={view} statistics={statistics} />}
    </>
  );
}
