'use client';

import { DATA_PANEL_MAX_HEIGHT } from '@/constants';
import { DATA_MENU_ID } from '@/features/brain-atlas-viewer/constants';
import { Card } from '@/ui/molecules/card';
import { EntityLeftMenu } from '@/ui/segments/explore/entity-left-menu';
import { useMiniDetailView, useSelectEntityClickEvent } from '@/ui/segments/mini-detail-view/event';
import { cn } from '@/utils/css-class';

import type { ReactNode } from 'react';

type TProps = { dataKey: string; children: ReactNode; isMenuHidden?: boolean };

export function DefaultContent({ children, dataKey, isMenuHidden = false }: TProps) {
  const { mdv, setMdv } = useMiniDetailView();

  useSelectEntityClickEvent((ev) => {
    setMdv(ev.detail.display);
  });

  return (
    <>
      <div
        id={DATA_MENU_ID}
        data-testid="explore-left-menu"
        inert={isMenuHidden}
        className={cn(
          '-mx-2 h-full min-h-0 overflow-x-clip px-1 [grid-area:aside]',
          DATA_PANEL_MAX_HEIGHT,
          'transition-opacity duration-350 ease-out',
          isMenuHidden && 'opacity-0',
          { hidden: mdv }
        )}
      >
        <Card
          id="explore-left-menu-entity-left-menu-card"
          borderless
          className="h-full w-full gap-0 py-0 shadow-none px-0"
        >
          <EntityLeftMenu dataKey={dataKey} />
        </Card>
      </div>
      {children}
    </>
  );
}
