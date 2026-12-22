'use client';

import { motion } from 'motion/react';
import { useParams } from 'next/navigation';
import { useState } from 'react';

import { useMediaQuery } from '@/hooks/use-media-query';
import { useDisableElementOverflow } from '@/ui/hooks/use-disable-element-overflow';
import { TopBar } from '@/ui/molecules/top-bar';
import { useMiniDetailView, useSelectEntityClickEvent } from '@/ui/segments/mini-detail-view/event';
import { WorkflowBreadcrumbProvider } from '@/ui/segments/workflows/browse/workflow-breadcrumb-context';
import { WorkflowBreadcrumb } from '@/ui/segments/workflows/elements/workflow-breadcrumb';
import { cn } from '@/utils/css-class';

import type { ReactNode } from 'react';

/** Spring used to animate the body ⇄ mini-detail-view column transition. */
const GRID_TRANSITION = {
  type: 'spring',
  stiffness: 320,
  damping: 30,
  mass: 0.6,
} as const;

export function WorkflowNewLayout({ children }: { children: ReactNode }) {
  const { type } = useParams<{ type: string }>();
  const { mdv, setMdv } = useMiniDetailView();
  useDisableElementOverflow({ id: 'workspace-body' });
  const [instant, setInstant] = useState(false);
  useSelectEntityClickEvent((ev) => {
    setMdv(ev.detail.display);
    setInstant(Boolean(ev.detail.instant));
  });

  const phone = useMediaQuery('(max-width: 767px)');
  const detailAlone = phone && mdv;
  const sideBySide = mdv && !phone;
  const gridTemplate = {
    gridTemplateColumns: sideBySide ? '3fr 2fr' : '1fr',
    gridTemplateRows: '1fr auto',
    gridTemplateAreas: sideBySide ? "'body mini-view' 'footer mini-view'" : "'body' 'footer'",
  };

  return (
    <div
      className={cn(
        'mx-2 flex h-full min-h-0 w-[calc(100%-10px)] flex-col',
        'has-[[data-toolbar-breadcrumb]]:[&>[data-slot=top-bar]]:hidden'
      )}
    >
      <WorkflowBreadcrumbProvider key={type}>
        <TopBar start={<WorkflowBreadcrumb />} />
        <div className="flex min-h-0 flex-1 flex-col">
          <motion.div
            id="browse-workflow-new-inner-layout"
            className={cn(
              'grid min-h-0 flex-1 gap-x-4 px-1 [grid-area:main]',
              detailAlone && [
                'relative [&>*:not(#mini-detail-view-container)]:invisible',
                '[&>#mini-detail-view-container]:absolute [&>#mini-detail-view-container]:inset-0',
              ]
            )}
            initial={gridTemplate}
            animate={gridTemplate}
            transition={instant ? { duration: 0 } : GRID_TRANSITION}
            style={{ willChange: 'grid-template-columns, grid-template-areas' }}
          >
            {children}
          </motion.div>
        </div>
      </WorkflowBreadcrumbProvider>
    </div>
  );
}
