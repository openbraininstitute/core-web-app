'use client';

import { useState } from 'react';

import { DATA_PANEL_MAX_HEIGHT } from '@/constants';
import { PaneSideResizeHandle, ShutPaneBar } from '@/features/circuit-viewer/pane-resize-handle';
import { Card } from '@/ui/molecules/card';
import { EntityLeftMenu } from '@/ui/segments/explore/entity-left-menu';
import { useMiniDetailView, useSelectEntityClickEvent } from '@/ui/segments/mini-detail-view/event';
import { cn } from '@/utils/css-class';

import type { ReactNode, RefObject } from 'react';
import type { useDataMenu } from '@/ui/segments/explore/use-data-menu';

type TProps = {
  children: ReactNode;
  /** Without it the menu stays open at its own width. */
  menu?: ReturnType<typeof useDataMenu>;
  gridRef?: RefObject<HTMLDivElement | null>;
};

export function DefaultContent({ children, menu, gridRef }: TProps) {
  const { mdv, setMdv } = useMiniDetailView();
  const [isChoosingRegion, setIsChoosingRegion] = useState(false);

  useSelectEntityClickEvent((ev) => {
    setMdv(ev.detail.display);
  });

  return (
    <>
      {menu?.isShut ? (
        <ShutPaneBar
          upright
          title="Data"
          onOpen={menu.open}
          className={cn('[grid-area:aside]', { hidden: mdv })}
        />
      ) : (
        <div
          id="explore-left-menu"
          data-testid="explore-left-menu"
          className={cn(
            '-mx-2 h-full min-h-0 overflow-x-clip px-1 [grid-area:aside]',
            DATA_PANEL_MAX_HEIGHT,
            { hidden: mdv }
          )}
        >
          <Card
            id="explore-left-menu-entity-left-menu-card"
            borderless
            className="h-full w-full gap-0 py-0 shadow-none px-0"
          >
            <EntityLeftMenu
              isChoosingRegion={isChoosingRegion}
              onChoosingRegionChange={setIsChoosingRegion}
            />
          </Card>
        </div>
      )}
      {children}
      {menu && gridRef && (
        <div
          role="presentation"
          data-testid="data-menu-edge"
          onDoubleClick={menu.reset}
          className={cn('relative z-20 -ml-2 w-0 [grid-area:body]', {
            hidden: mdv,
            invisible: isChoosingRegion,
          })}
        >
          <PaneSideResizeHandle
            containerRef={gridRef}
            minWidth={0}
            onResize={menu.onDrag}
            onDragChange={menu.onDragChange}
          />
        </div>
      )}
    </>
  );
}
