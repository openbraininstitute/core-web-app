'use client';

import { useEffect, useRef } from 'react';

import { tablePaneTitle } from '@/features/circuit-nodes/types';
import { PaneSideResizeHandle, ShutPaneBar } from '@/features/circuit-viewer/pane-resize-handle';
import {
  SceneTablePaneProvider,
  useSceneTablePaneHost,
} from '@/features/circuit-viewer/scene-table-pane';
import {
  BLOCKS_AND_FORM_COLUMNS_CLASS,
  BOX_CLASS,
  PANE_INSET_CLASS,
} from '@/features/scan-config/components/shared/box-class';
import { Right } from '@/features/scan-config/components/ui-columns';
import { ScanConfigActivity } from '@/features/scan-config/types';
import { StackedPanes } from '@/features/spike-viewer/spike-statistics/stacked-panes';
import { StackedSplit } from '@/features/spike-viewer/types';
import { cn } from '@/utils/css-class';

import { useCollapsingColumns } from './collapsing-columns';
import { ConfigForm, LeftColumn, MiddleColumn } from './columns';

import type { ReactNode, RefObject } from 'react';
import type { TStackedSplit } from '@/features/spike-viewer/types';
import type { ScanConfigTemplateProps } from './types';
import type { ScanConfigTemplateState } from './use-scan-config-template';

type Props = {
  props: ScanConfigTemplateProps;
  state: ScanConfigTemplateState;
};

/**
 * Default scan-config layout: Left tabs, Middle form, Right preview in a
 * `1fr 1fr 2fr` grid.
 *
 * The page opens on the blocks' list alone, in a slim window on the left, the form folded away
 * and the preview spread over the rest. The form opens out beside the list, the preview
 * narrowing to make room, when a block is picked, and folds away again when there is no form to
 * show, or by the × at its top right.
 *
 * Dragging the preview's left edge left narrows the middle column, then shuts it, then shuts the
 * left one too, into a Parameters bar, so the preview, the 3D view and its table, has the width.
 * The form shut alone leaves no bar: picking a block opens it again. The bar opens both. The edge
 * never drags right of the middle, so the preview keeps half the width at least.
 */
export function DefaultConfigColumns({ props, state }: Props) {
  const boxed = props.activity === ScanConfigActivity.Simulate;
  const { gridRef, template, shut, onEdgeDrag, reset } = useCollapsingColumns();
  // Opening a block, from the list or the table's Neuron Set, shows its form again.
  const opened = `${state.selectedRootElement}/${state.selectedEntry}`;
  const lastOpened = useRef(opened);
  useEffect(() => {
    if (lastOpened.current === opened) return;
    lastOpened.current = opened;
    if (shut !== 'none') reset();
  }, [opened, shut, reset]);
  // A pick in the list counts even where it changes nothing: the block already selected.
  const picking =
    <A extends unknown[]>(set: (...args: A) => void) =>
    (...args: A) => {
      set(...args);
      state.setFormRevealed(true);
      if (shut === 'middle') reset();
    };
  const listState: ScanConfigTemplateState = {
    ...state,
    setSelectedRootElement: picking(state.setSelectedRootElement),
    setSelectedEntry: picking(state.setSelectedEntry),
  };
  const alone = shut === 'none' && (!state.formRevealed || !state.editing);
  // Folded, the list is alone whatever width the form had been dragged to: that width is back
  // when it opens again.
  const dragged = template !== null && !alone;
  return (
    <div
      ref={gridRef}
      className={cn(
        'grid h-full min-h-0 w-full gap-1.25 *:min-w-0',
        !dragged && [COLUMNS_EASE, alone ? ALONE_COLUMNS_GRID : DEFAULT_COLUMNS_GRID]
      )}
      style={dragged ? { gridTemplateColumns: template } : undefined}
    >
      {/* The blocks and their form in one window, as the preview's views are: its ring a pixel
          under the page's clip, its foot level with theirs. The form keeps only the rule between
          the two, and a subgrid keeps both on the grid's tracks as they are dragged. */}
      <ConfigForm
        props={props}
        state={state}
        className={cn(
          BOX_CLASS,
          // a pixel in for its ring, which then meets the project selector's left edge
          'mt-px mb-3 ml-px grid min-h-0 grid-rows-1 gap-x-0 overflow-hidden py-3',
          shut === 'none' ? cn('col-span-2', BLOCKS_AND_FORM_COLUMNS_CLASS) : 'grid-cols-1',
          shut === 'both' && 'hidden'
        )}
      >
        <div className="h-full min-h-0">
          {/* folded, a form is not showing even for a block picked: a click on it opens it */}
          <LeftColumn props={props} state={listState} formShown={!alone && shut === 'none'} />
        </div>
        {shut === 'none' && (
          <div
            className={cn(
              'h-full min-h-0 min-w-0 border-l border-gray-200',
              alone ? 'opacity-0' : 'opacity-100 transition-opacity delay-160 duration-650'
            )}
            // folded away, it is not there to read, to click or to tab into either
            inert={alone}
          >
            <MiddleColumn
              props={props}
              state={state}
              // scrolls to the window's edges, over its padding
              className="-my-3 h-[calc(100%+1.5rem)] border-x-0 py-3"
              // the × at the form's top right folds it away again, until a block is next picked
              onClose={() => state.setFormRevealed(false)}
            />
          </div>
        )}
      </ConfigForm>
      {shut === 'middle' && (
        // the form's track with nothing in it, so the preview keeps its own
        <div aria-hidden />
      )}
      {shut === 'both' && (
        // Its ring a pixel under the page's clip, and its foot level with the preview's boxes:
        // with the list shut too, the one way back.
        <ShutPaneBar upright title="Parameters" onOpen={reset} className="mt-px mb-3 ml-px" />
      )}
      <PreviewColumn boxed={boxed} edge={{ gridRef, onDrag: onEdgeDrag, onReset: reset }}>
        <RightColumn props={props} state={state} inset={boxed} />
      </PreviewColumn>
    </div>
  );
}

/**
 * The right column. A simulation's is boxed as its results' views are, so its
 * Configuration and Simulations tabs read as one: the preview in a box, and the
 * 3D view's nodes table in one of its own under it, either side of the same
 * grab bar, which shuts either one into a bar.
 */
export function PreviewColumn({
  boxed,
  split = StackedSplit.Config,
  edge,
  children,
}: {
  boxed: boolean;
  split?: Extract<TStackedSplit, typeof StackedSplit.Config | typeof StackedSplit.Isolated>;
  /** The grab bar on its left edge, which the columns before it give way to. */
  edge?: {
    gridRef: RefObject<HTMLDivElement | null>;
    onDrag: (x: number) => void;
    onReset: () => void;
  };
  children: ReactNode;
}) {
  const table = useSceneTablePaneHost();
  const handle = edge && (
    // A double click puts the columns back as they were. The bar sits halfway between the column
    // before and the pane: past the grid's gap (0.3125rem) the pane is inset 0.75rem.
    <div onDoubleClick={edge.onReset} className="absolute inset-y-0 left-[0.21875rem]">
      <PaneSideResizeHandle containerRef={edge.gridRef} minWidth={0} onResize={edge.onDrag} />
    </div>
  );
  if (!boxed) {
    return (
      <div className="relative h-full min-h-0 min-w-0">
        {handle}
        <div className={cn('h-full min-h-0 overflow-hidden', PANE_INSET_CLASS)}>{children}</div>
      </div>
    );
  }
  return (
    <SceneTablePaneProvider value={table.value}>
      <div className="relative h-full min-h-0 min-w-0">
        {handle}
        <StackedPanes
          split={split}
          bottomShare={0.4}
          top={{
            title: '3D View',
            keepsSize: true,
            boxClassName: 'overflow-hidden',
            content: children,
          }}
          bottom={
            table.shown
              ? {
                  title: tablePaneTitle(table.view),
                  boxClassName: 'px-3 pt-1 pb-2',
                  content: <div ref={table.setTarget} className="flex h-full min-h-0 flex-col" />,
                }
              : null
          }
        />
      </div>
    </SceneTablePaneProvider>
  );
}

export const DEFAULT_COLUMNS_GRID = 'grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,2fr)]';
/** The same with the form's track folded to nothing and the preview the wider for it. */
const ALONE_COLUMNS_GRID = 'grid-cols-[minmax(0,1fr)_minmax(0,0fr)_minmax(0,3fr)]';
/** The form opening out beside the list, and folding away. */
const COLUMNS_EASE =
  'transition-[grid-template-columns] duration-650 ease-[cubic-bezier(0.22,1,0.36,1)]';

function RightColumn({ props, state, inset }: Props & { inset: boolean }) {
  return (
    <Right
      activity={props.activity}
      entityType={props.entityType}
      entity={props.entity}
      selectedEntry={state.selectedEntry}
      selectedRootElement={state.selectedRootElement}
      onCreateEntry={state.createEntry}
      setConfig={state.setConfig}
      schema={props.schema}
      schemaMappingConfig={props.schemaMappingConfig}
      locked={state.editingLocked}
      inset={inset}
    />
  );
}
