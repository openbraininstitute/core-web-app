'use client';

import { tablePaneTitle } from '@/features/circuit-nodes/types';
import { PaneSideResizeHandle } from '@/features/circuit-viewer/pane-resize-handle';
import {
  SceneTablePaneProvider,
  useSceneTablePaneHost,
} from '@/features/circuit-viewer/scene-table-pane';
import { PANE_INSET_CLASS } from '@/features/scan-config/components/shared/box-class';
import { StackedPanes } from '@/features/spike-viewer/spike-statistics/stacked-panes';
import { StackedSplit } from '@/features/spike-viewer/types';
import { cn } from '@/utils/css-class';

import type { ReactNode, RefObject } from 'react';
import type { TStackedSplit } from '@/features/spike-viewer/types';

/**
 * The right column. A simulation's, and any circuit's, is boxed as a simulation's
 * results' views are: the preview in a box, and the 3D view's nodes table in one
 * of its own under it, either side of the same grab bar, which shuts either one
 * into a bar. The two go full screen together.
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
  const { value, shown, view, setTarget, setFullscreenRoot } = useSceneTablePaneHost();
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
    <SceneTablePaneProvider value={value}>
      <div className="relative h-full min-h-0 min-w-0">
        {handle}
        <div
          ref={setFullscreenRoot}
          className="h-full min-h-0 [&:fullscreen]:bg-neutral-1 [&:fullscreen]:pt-3 [&:fullscreen]:pr-3"
        >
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
              shown
                ? {
                    title: tablePaneTitle(view),
                    boxClassName: 'px-3 pt-1 pb-2',
                    content: <div ref={setTarget} className="flex h-full min-h-0 flex-col" />,
                  }
                : null
            }
          />
        </div>
      </div>
    </SceneTablePaneProvider>
  );
}
