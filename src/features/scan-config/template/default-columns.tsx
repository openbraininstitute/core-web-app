'use client';

import { useEffect, useRef } from 'react';

import { ShutPaneBar } from '@/features/circuit-viewer/pane-resize-handle';
import { hasTablePane } from '@/features/scan-config/components/model-preview/helpers';
import {
  BLOCKS_AND_FORM_COLUMNS_CLASS,
  BOX_CLASS,
} from '@/features/scan-config/components/shared/box-class';
import { Right } from '@/features/scan-config/components/ui-columns';
import { cn } from '@/utils/css-class';

import { useCollapsingColumns } from './collapsing-columns';
import { ConfigForm, LeftColumn, MiddleColumn } from './columns';
import { PreviewColumn } from './preview-column';

import type { ScanConfigTemplateProps } from './types';
import type { ScanConfigTemplateState } from './use-scan-config-template';

type Props = {
  props: ScanConfigTemplateProps;
  state: ScanConfigTemplateState;
};

/** Default scan-config layout: list, form and preview in a `1fr 1fr 2fr` grid, the form foldable. */
export function DefaultConfigColumns({ props, state }: Props) {
  const boxed = hasTablePane({ activity: props.activity, entityType: props.entityType });
  const { gridRef, template, shut, onEdgeDrag, reset } = useCollapsingColumns();
  // Opening a block, from the list or the table's Neuron Set, shows its form again.
  const opened = `${state.selectedRootElement}/${state.selectedEntry}`;
  const lastOpened = useRef(opened);
  useEffect(() => {
    if (lastOpened.current === opened) return;
    lastOpened.current = opened;
    if (shut !== 'none') reset();
  }, [opened, shut, reset]);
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
          <LeftColumn props={props} state={listState} formShown={!alone && shut === 'none'} />
        </div>
        {shut === 'none' && (
          <div
            className={cn(
              'h-full min-h-0 min-w-0 border-l border-gray-200',
              alone ? 'opacity-0' : 'opacity-100 transition-opacity delay-160 duration-650'
            )}
            inert={alone}
          >
            <MiddleColumn
              props={props}
              state={state}
              className="-my-3 h-[calc(100%+1.5rem)] border-x-0 py-3"
              onClose={() => state.setFormRevealed(false)}
            />
          </div>
        )}
      </ConfigForm>
      {shut === 'middle' && (
        // keeps the form's grid track
        <div aria-hidden />
      )}
      {shut === 'both' && (
        <ShutPaneBar upright title="Parameters" onOpen={reset} className="mt-px mb-3 ml-px" />
      )}
      <PreviewColumn boxed={boxed} edge={{ gridRef, onDrag: onEdgeDrag, onReset: reset }}>
        <RightColumn props={props} state={state} inset={boxed} />
      </PreviewColumn>
    </div>
  );
}

export const DEFAULT_COLUMNS_GRID = 'grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,2fr)]';
/** The same with the form's track folded to nothing and the preview the wider for it. */
const ALONE_COLUMNS_GRID = 'grid-cols-[minmax(0,1fr)_minmax(0,0fr)_minmax(0,3fr)]';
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
