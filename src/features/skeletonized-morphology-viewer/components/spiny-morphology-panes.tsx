'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { match, P } from 'ts-pattern';

import {
  SpinyMorphologyPackNoPackReason,
  type TSpinyMorphologyPackStatus,
} from '@/api/small-scale-simulator/cell-morphology/spiny-morphology-pack';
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

import { ColourBy } from '../helpers';
import { useSpinyMorphology, useSpinyPackStatus } from '../hooks';
import { ArborsPane } from './arbors-pane';
import { SelectionStatistics } from './selection-statistics';
import { StatisticsPane } from './statistics-pane';

import type { ReactNode } from 'react';
import type { TColourBy, TSelection, TVisibility } from '../types';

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
const PANEL_TITLES = ['3D View', 'Statistics'] as const;

/** What the Arbors pane says where the pack cannot be read yet, or at all. */
function packNote(status: TSpinyMorphologyPackStatus | undefined): string | null {
  return match(status)
    .with(
      { state: MorphologyPackState.Building },
      () => 'Preparing the morphology, this takes a few minutes'
    )
    .with({ state: MorphologyPackState.Failed }, () => "Couldn't prepare the morphology")
    .with(
      { state: MorphologyPackState.Refused, reason: SpinyMorphologyPackNoPackReason.TooLarge },
      () => 'This morphology is too large to show'
    )
    .with(
      { state: MorphologyPackState.Refused, reason: SpinyMorphologyPackNoPackReason.NoSpines },
      () => 'This morphology has no spines to show'
    )
    .with({ state: MorphologyPackState.Refused }, () => "This morphology's file can't be read")
    .with(P.union(undefined, { state: MorphologyPackState.Ready }), () => null)
    .exhaustive();
}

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
}: {
  morphologyId: string;
  /** The EM mesh it was skeletonized from, where the run says. */
  meshId: string | null;
  entityCard: ReactNode;
}) {
  const sidePanel = useResultsSidePanel();
  const status = useSpinyPackStatus(morphologyId);
  const { data: morphology, isError } = useSpinyMorphology(morphologyId, status);
  const [selection, setSelection] = useState<TSelection>(NOTHING_SELECTED);
  const [colourBy, setColourBy] = useState<TColourBy>(ColourBy.Type);
  const [visibility, setVisibility] = useState<TVisibility>(SHOW_ALL);
  const [spineSpin, setSpineSpin] = useState(true);
  const note = isError ? "Couldn't read the morphology" : packNote(status);
  const ready = status?.state === MorphologyPackState.Ready ? status : null;
  const panelOpen = Boolean(sidePanel?.open);
  const viewMounted = useViewMount(sidePanel);
  if (!panelOpen && selection.spine !== null) setSelection({ ...selection, spine: null });

  const arbors = match({ note, morphology })
    .with({ note: P.string }, ({ note: text }) => <Note>{text}</Note>)
    .with({ morphology: P.nonNullable }, ({ morphology: m }) => (
      <ArborsPane
        morphology={m}
        selection={selection}
        colourBy={colourBy}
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
    ))
    .otherwise(() => <PaneSpinner />);

  const view = match({ isError, morphology, ready, viewMounted })
    .with({ isError: true }, () => <Note>Couldn't read the morphology</Note>)
    .with(
      { morphology: P.nonNullable, ready: P.nonNullable, viewMounted: true },
      ({ morphology: m, ready: pack }) => (
        <SpinyView
          key={pack.sha256}
          morphologyId={morphologyId}
          morphology={m}
          pack={pack}
          meshId={meshId}
          selection={selection}
          onSelect={setSelection}
          colourBy={colourBy}
          onColourBy={setColourBy}
          visibility={visibility}
          onVisibility={setVisibility}
          spineSpin={spineSpin}
          onSpineSpin={setSpineSpin}
        />
      )
    )
    .otherwise(() => <PaneSpinner />);

  return (
    <>
      <StackedPanes
        split={StackedSplit.File}
        top={{
          title: FILE_TITLES[0],
          boxClassName: 'p-3',
          content: (
            <>
              {sidePanel && !panelOpen && ready && !isError && (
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
            <div className="flex flex-col gap-6" data-testid="spiny-selection-pane">
              {morphology && (
                <SelectionStatistics
                  morphology={morphology}
                  selection={selection}
                  colourBy={colourBy}
                  spin={{
                    value: spineSpin,
                    onChange: setSpineSpin,
                    onClose: () => setSelection((s) => ({ ...s, spine: null })),
                  }}
                />
              )}
              {entityCard}
            </div>
          ),
        }}
      />
      {sidePanel && (
        <PanelPortals
          sidePanel={sidePanel}
          view={view}
          statistics={
            morphology ? (
              <StatisticsPane
                morphology={morphology}
                selection={selection}
                colourBy={colourBy}
                onSelect={setSelection}
              />
            ) : (
              <PaneSpinner />
            )
          }
        />
      )}
    </>
  );
}
