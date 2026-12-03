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

import { ColourBy } from '../helpers';
import { usePalette, useSpinyMorphology, useSpinyPackStatus } from '../hooks';
import { packNote } from '../pack-note';
import { useViewSettings } from '../use-view-settings';
import { ArborsPane } from './arbors-pane';
import { SelectionStatistics } from './selection-statistics';
import { StatisticsPane } from './statistics-pane';

import type { ReactNode } from 'react';
import type { TColourBy, TSelection, TSpinyMorphology, TVisibility } from '../types';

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
  open: 'Click a spine in the 3D view to see its details',
  shut: 'Open the 3D view to pick a spine',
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
  meshId,
  entityCard,
  actions,
}: {
  morphologyId: string;
  /** The EM mesh it was skeletonized from, where the run says. */
  meshId: string | null;
  /** Stands in for the statistics where the morphology can't be shown. */
  entityCard: ReactNode;
  actions: ReactNode;
}) {
  const sidePanel = useResultsSidePanel();
  const status = useSpinyPackStatus(morphologyId);
  const { data: morphology, isError } = useSpinyMorphology(morphologyId, status);
  const [selection, setSelection] = useState<TSelection>(NOTHING_SELECTED);
  const [colourBy, setColourBy] = useState<TColourBy>(ColourBy.Type);
  const [visibility, setVisibility] = useState<TVisibility>(SHOW_ALL);
  const [spineSpin, setSpineSpin] = useState(true);
  const { settings, update } = useViewSettings();
  const colours = usePalette(settings.dark);
  // The list and the charts follow a drag in the colour picker as fast as they can.
  const palette = useDeferredValue(colours.palette);
  const note = isError ? "Couldn't read the morphology" : packNote(status);
  const pane = (show: (m: TSpinyMorphology) => ReactNode) =>
    match({ note, morphology })
      .with({ note: P.string }, ({ note: text }) => <Note>{text}</Note>)
      .with({ morphology: P.nonNullable }, ({ morphology: m }) => show(m))
      .otherwise(() => <PaneSpinner />);
  const unshowable = note !== null && status?.state !== MorphologyPackState.Building;
  const ready = status?.state === MorphologyPackState.Ready ? status : null;
  const panelOpen = Boolean(sidePanel?.open);
  const viewMounted = useViewMount(sidePanel);
  if (!panelOpen && selection.spine !== null) setSelection({ ...selection, spine: null });

  const arbors = pane((m) => (
    <ArborsPane
      morphology={m}
      selection={selection}
      colourBy={colourBy}
      palette={palette}
      onSelect={setSelection}
      onlySelected={
        panelOpen
          ? {
              value: visibility.onlySelected,
              onChange: (onlySelected) => setVisibility((v) => ({ ...v, onlySelected })),
            }
          : undefined
      }
    />
  ));

  const view = pane((m) =>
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
            onSelect={setSelection}
            colourBy={colourBy}
            onColourBy={setColourBy}
            colours={colours}
            settings={settings}
            update={update}
            visibility={visibility}
            onVisibility={setVisibility}
            spineSpin={spineSpin}
            onSpineSpin={setSpineSpin}
          />
        </ErrorBoundary>
      ))
      .otherwise(() => <PaneSpinner />)
  );

  const selected = unshowable
    ? entityCard
    : pane((m) => (
        <SelectionStatistics
          morphology={m}
          selection={selection}
          colourBy={colourBy}
          palette={palette}
          hint={sidePanel ? SPINE_HINTS[panelOpen ? 'open' : 'shut'] : null}
          spin={{
            value: spineSpin,
            onChange: setSpineSpin,
            onClose: () => setSelection((s) => ({ ...s, spine: null })),
          }}
        />
      ));

  const statistics = pane((m) => (
    <StatisticsPane
      morphology={m}
      selection={selection}
      colourBy={colourBy}
      palette={palette}
      onSelect={setSelection}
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
              {!unshowable && (
                <div className="flex shrink-0 items-center justify-end gap-2 pb-2">
                  {actions}
                  {sidePanel && !panelOpen && ready && (
                    <OpenPanelButton titles={PANEL_TITLES} onOpen={() => sidePanel.setOpen(true)} />
                  )}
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
