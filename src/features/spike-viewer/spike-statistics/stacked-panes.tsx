'use client';

import { RiArrowRightLine } from '@remixicon/react';
import { Spin } from 'antd';
import { atom, useAtom } from 'jotai';
import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { match } from 'ts-pattern';

import {
  KeptTablePlaceholder,
  useKeptTableTitle,
} from '@/features/circuit-nodes/connectivity/table-matrix';
import {
  PaneResizeHandle,
  SHUT_BAR_SIZE,
  ShutPaneBar,
  useShuttingSplit,
} from '@/features/circuit-viewer/pane-resize-handle';
import { BOX_CLASS } from '@/features/scan-config/components/shared/box-class';
import { useResultsSidePanel } from '@/features/scan-config/components/shared/results-layout';
import { StackedSplit } from '@/features/spike-viewer/types';
import { PILL_CLASS } from '@/ui/molecules/select/pill-select';
import { Skeleton } from '@/ui/molecules/skeleton';
import { cn } from '@/utils/css-class';

import type { PaneShut } from '@/features/circuit-viewer/pane-resize-handle';
import type { TStackedPane, TStackedSplit } from '@/features/spike-viewer/types';

/** Either side of the grab bar between the panes. */
const GUTTER = 12;
/** What each pane keeps while open, until dragged on under half of it: its box and the gutter. */
const DEFAULT_FLOORS = [GUTTER + 200, GUTTER + 160] as const;
/** The panel's: the 3D player over the statistics, whose plot needs room under its controls. */
export const PANEL_FLOORS = [GUTTER + 200, GUTTER + 220] as const;

/** The bottom pane's last dragged room, per shared split. */
const bottomRoomAtoms = {
  [StackedSplit.File]: atom<number | null>(null),
  [StackedSplit.Panel]: atom<number | null>(null),
  [StackedSplit.Config]: atom<number | null>(null),
};

/**
 * Two views of a results layout's file or panel, each in a white box, one over
 * the other either side of a grab bar. Dragged far enough, the bar shuts a box
 * into a bar naming it, which the layout keeps (`split` is its name there),
 * and the other takes the room. Without a bottom pane the top one has it all.
 * The configuration's right column (`config`) has no results layout, and keeps
 * which pane is shut itself. Its top box's ring, a pixel outside the box, is
 * level with the top of the rule beside the form, where the page clips; its
 * foot is level with the generate button's.
 */
export function StackedPanes({
  split,
  top,
  bottom = null,
  bottomShare = 0.5,
  floors = DEFAULT_FLOORS,
}: {
  split: TStackedSplit;
  top: TStackedPane;
  bottom?: TStackedPane | null;
  /** The bottom pane's share of the room until the bar is dragged. */
  bottomShare?: number;
  /** What the top pane and the bottom one keep while open, the gutter included. */
  floors?: readonly [number, number];
}) {
  const sidePanel = useResultsSidePanel();
  // A layout effect, seeded by hand: the observer's first report only lands a
  // frame after `observe`, and the panes would be sized off a zero height.
  const areaRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  useLayoutEffect(() => {
    const area = areaRef.current;
    if (!area) return;
    setHeight(area.getBoundingClientRect().height);
    const observer = new ResizeObserver(([entry]) => setHeight(entry.contentRect.height));
    observer.observe(area);
    return () => observer.disconnect();
  }, []);
  const [isolatedRoom] = useState(() => atom<number | null>(null));
  const [chosen, setChosen] = useAtom(
    split === StackedSplit.Isolated ? isolatedRoom : bottomRoomAtoms[split]
  );
  const [ownShut, setOwnShut] = useState<PaneShut>(null);
  const layoutSplit = split === StackedSplit.File || split === StackedSplit.Panel ? split : null;
  const panes = useShuttingSplit({
    chosen,
    onChosenChange: setChosen,
    shut: layoutSplit ? (sidePanel?.shuts[layoutSplit] ?? null) : ownShut,
    onShutChange: !bottom
      ? undefined
      : layoutSplit
        ? sidePanel
          ? (shut) => sidePanel.setShut(layoutSplit, shut)
          : undefined
        : setOwnShut,
    total: height,
    floors,
    preferred: Math.round(height * bottomShare),
  });
  const topShut = panes.shut === 'start';
  const bottomShut = panes.shut === 'end';
  // The bottom pane's room, the gutter over it included: a shut pane is its
  // bar, and the other takes the rest.
  const room = !bottom
    ? 0
    : topShut
      ? height - (SHUT_BAR_SIZE + GUTTER)
      : bottomShut
        ? GUTTER + SHUT_BAR_SIZE
        : panes.size;

  return (
    <div
      className={cn(
        'flex h-full min-h-0 flex-col',
        // Beside the panel a file's views take the page's left edge, as the lists did, and the
        // panel's its right. Between the two each keeps a GUTTER from the grab bar, as panes do
        // from theirs; the file's column ends a grid gap (gap-1.25) short of that bar.
        match({ split, panelOpen: Boolean(sidePanel?.open) })
          .with(
            { split: StackedSplit.File, panelOpen: true },
            () => 'pl-px pr-[calc(12px-0.3125rem)]'
          )
          .with({ split: StackedSplit.Panel }, () => 'pl-[12px] pr-px')
          .otherwise(() => 'pl-3 pr-px'),
        'pt-px pb-3'
      )}
    >
      <div className="flex min-h-0 flex-1">
        <div ref={areaRef} className="relative min-h-0 min-w-0 flex-1">
          <div
            className={cn(
              BOX_CLASS,
              'absolute inset-x-0 top-0 flex flex-col',
              top.boxClassName,
              topShut && (top.keepsSize ? 'pointer-events-none invisible' : 'hidden')
            )}
            style={{ bottom: bottom ? (topShut ? panes.size : room) + GUTTER : 0 }}
            aria-hidden={topShut || undefined}
            inert={topShut || undefined}
          >
            {top.content}
          </div>
          {bottom && (
            <div
              className={cn(
                BOX_CLASS,
                'absolute inset-x-0 bottom-0 flex flex-col',
                bottom.boxClassName,
                bottomShut && (bottom.keepsSize ? 'pointer-events-none invisible' : 'hidden')
              )}
              style={{ height: (bottomShut ? panes.size : room) - GUTTER }}
              aria-hidden={bottomShut || undefined}
              inert={bottomShut || undefined}
            >
              {bottom.content}
            </div>
          )}
          {topShut && (
            <ShutPaneBar
              title={top.title}
              className="absolute inset-x-0 top-0"
              onOpen={panes.open}
            />
          )}
          {bottom && bottomShut && (
            <ShutPaneBar
              title={bottom.title}
              className="absolute inset-x-0 bottom-0"
              onOpen={panes.open}
            />
          )}
          {bottom && (
            // Over the bottom pane, or its bar. The floors live in the split,
            // which knows when the room is too short to honour them.
            <div className="absolute inset-x-0" style={{ bottom: room }}>
              <PaneResizeHandle
                containerRef={areaRef}
                minHeight={0}
                onResize={panes.onResize}
                onDragChange={panes.onDragChange}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** A pane's wait for what it will hold: a spinner in the middle of its box. */
export function PaneSpinner() {
  return (
    <div className="flex h-full min-h-0 flex-1 items-center justify-center">
      <Spin />
    </div>
  );
}

/** Where a panel's plots are put from elsewhere, a spinner until they are. */
export function PlotsSlot({ slotRef }: { slotRef: (slot: HTMLDivElement | null) => void }) {
  return (
    <>
      <div ref={slotRef} className="peer flex h-full min-h-0 flex-col" />
      <div className="absolute inset-0 hidden items-center justify-center peer-empty:flex">
        <Spin />
      </div>
    </>
  );
}

/**
 * A results view's panes while its report loads, laid out as they will be: the plot's box
 * waiting, the nodes table the view before kept in its own, so a table over the same cells
 * stays where it is, and the button to the panel, whose panes wait beside them once it is up.
 */
export function LoadingFilePanes({
  title,
  panelTitles,
  tableTitle,
}: {
  /** What the plot over the table is called, for its bar if it is shut. */
  title: string;
  /** The panes the panel will hold, the top one first. */
  panelTitles: readonly string[];
  /** A table that is not over the nodes, so no nodes table is kept. */
  tableTitle?: string;
}) {
  const sidePanel = useResultsSidePanel();
  const keptTitle = useKeptTableTitle();
  const shownTitle = tableTitle ?? keptTitle;
  const [panelTop, panelBottom] = panelTitles;
  const tableSkeleton = <Skeleton className="my-2 min-h-0 flex-1 rounded-lg" />;
  return (
    <>
      <StackedPanes
        split={StackedSplit.File}
        top={{
          title,
          boxClassName: 'p-2',
          content: (
            <>
              {sidePanel && !sidePanel.open && (
                <div className="flex shrink-0 justify-end px-1 pb-1">
                  <OpenPanelButton titles={panelTitles} onOpen={() => sidePanel.setOpen(true)} />
                </div>
              )}
              <PaneSpinner />
            </>
          ),
        }}
        bottom={{
          title: shownTitle,
          boxClassName: 'px-3 pt-1 pb-2',
          content: tableTitle ? tableSkeleton : <KeptTablePlaceholder fallback={tableSkeleton} />,
        }}
      />
      {sidePanel?.open &&
        sidePanel.target &&
        createPortal(
          <StackedPanes
            split={StackedSplit.Panel}
            floors={PANEL_FLOORS}
            top={{ title: panelTop, content: <PaneSpinner /> }}
            bottom={panelBottom ? { title: panelBottom, content: <PaneSpinner /> } : null}
          />,
          sidePanel.target
        )}
      {sidePanel?.fileStrip &&
        createPortal(
          <ShutPaneBar upright title={[title, shownTitle]} onOpen={sidePanel.openColumns} />,
          sidePanel.fileStrip
        )}
      {sidePanel?.panelStrip &&
        createPortal(
          <ShutPaneBar upright title={panelTitles} onOpen={sidePanel.openColumns} />,
          sidePanel.panelStrip
        )}
    </>
  );
}

/** Over a file's panes while the panel is not up: opens it, naming what it holds. */
export function OpenPanelButton({
  titles,
  onOpen,
}: {
  titles: readonly string[];
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className={cn(PILL_CLASS, 'shrink-0 bg-purple-600 text-white hover:bg-purple-700')}
    >
      {titles.join(' · ')}
      <RiArrowRightLine className="size-4" />
    </button>
  );
}
