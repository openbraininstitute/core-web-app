'use client';

import { motion } from 'motion/react';

import { useMiniDetailView, useSelectEntityClickEvent } from '@/ui/segments/mini-detail-view/event';
import { cn } from '@/utils/css-class';

import type { ReactNode } from 'react';

type Props = {
  children: ReactNode;
  /** Merged last: replaces the insets where the layout is embedded. */
  className?: string;
};

export const BODY_TO_EDGE_CLASS =
  'mr-[calc(-1*(--spacing(3)+var(--page-gutter)))] -mb-3 h-auto w-auto';

export function DataInnerLayout({ children, className }: Props) {
  const { mdv, setMdv } = useMiniDetailView();
  useSelectEntityClickEvent((ev) => {
    setMdv(ev.detail.display);
  });

  return (
    <motion.div
      id="data-inner-layout"
      className={cn(
        'bg-background grid min-h-0 w-full grid-rows-[minmax(0,1fr)]',
        'gap-4 overflow-x-clip pr-[calc(--spacing(3)+var(--page-gutter))] pl-5 [grid-area:main]',
        className
      )}
      initial={false}
      animate={{
        gridTemplateColumns: mdv ? '3fr 2fr' : '24rem 1fr',
        gridTemplateAreas: mdv ? "'body mini-view'" : "'aside body'",
      }}
      transition={{
        type: 'spring',
        stiffness: 320,
        damping: 30,
        mass: 0.6,
      }}
      style={{ willChange: 'grid-template-columns, grid-template-areas' }}
    >
      {children}
    </motion.div>
  );
}
