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
const FILE_TITLES = ['3D View', 'Arbors'] as const;
const PANEL_TITLES = ['Statistics', 'Selection'] as const;
const SIDE_FLOORS = [PANEL_FLOORS[1], PANEL_FLOORS[0]] as const;

function Note({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center px-6 text-center text-sm text-neutral-4">
      {children}
    </div>
  );
}

/** The panel's statistics over the selection, and the bars the columns shut into. */
function PanelPortals({
  sidePanel,
  statistics,
  selected,
}: {
  sidePanel: ResultsSidePanel;
  statistics: ReactNode;
  selected: ReactNode;
}) {
  return (
    <>
      {sidePanel.open &&
        sidePanel.target &&
        createPortal(
          <StackedPanes
            split={StackedSplit.Panel}
            floors={SIDE_FLOORS}
            top={{ title: PANEL_TITLES[0], boxClassName: 'p-3', content: statistics }}
            bottom={{
              title: PANEL_TITLES[1],
              boxClassName: 'overflow-y-auto p-3',
              content: (
                <div className="flex min-h-full flex-col" data-testid="spiny-selection-pane">
                  {selected}
                </div>
              ),
            }}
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

/** A skeletonized morphology with spines: its 3D view over its arbors, and the statistics over the selection in the side panel. */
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
  /** Stands in for the arbors where the morphology can't be shown. */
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
  const pane = (show: (m: TSpinyMorphology) => ReactNode, waiting: ReactNode = null) =>
    match({ note, wait, morphology })
      .with({ note: P.string }, ({ note: text }) => <Note>{text}</Note>)
      .with({ wait: P.nonNullable }, () => waiting)
      .with({ morphology: P.nonNullable }, ({ morphology: m }) => show(m))
      .otherwise(() => <PaneSpinner />);

  const arbors = unshowable ? (
    <div className="min-h-0 flex-1 overflow-y-auto">{entityCard}</div>
  ) : (
    pane(
      (m) => (
        <ArborsPane
          morphology={m}
          selection={selection}
          colourBy={colourBy}
          palette={palette}
          onSelect={select}
        />
      ),
      <ArborsSkeleton />
    )
  );

  const view = pane(
    (m) =>
      ready ? (
        <ErrorBoundary
          key={ready.sha256}
          fallback={<Note>Couldn't show the 3D view</Note>}
          onError={(e) => logError('The 3D view of the spiny morphology failed', e)}
        >
          <SpinyView
            morphologyId={morphologyId}
            morphology={m}
            pack={ready}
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
          />
        </ErrorBoundary>
      ) : (
        <PaneSpinner />
      ),
    wait && <PackProgress wait={wait} />
  );

  const selected = pane(
    (m) => (
      <SelectionStatistics
        morphology={m}
        selection={selection}
        colourBy={colourBy}
        palette={palette}
        onFocusSpine={() => select({ ...selection })}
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
        top={{ title: FILE_TITLES[0], keepsSize: true, content: view }}
        bottom={{
          title: FILE_TITLES[1],
          boxClassName: 'p-3',
          content: (
            <>
              {!unshowable && sidePanel && !sidePanel.open && ready && (
                <div className="flex shrink-0 justify-end pb-2">
                  <OpenPanelButton titles={PANEL_TITLES} onOpen={() => sidePanel.setOpen(true)} />
                </div>
              )}
              {arbors}
            </>
          ),
        }}
      />
      {sidePanel && (
        <PanelPortals sidePanel={sidePanel} statistics={statistics} selected={selected} />
      )}
    </>
  );
}
