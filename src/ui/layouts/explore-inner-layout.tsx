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

export function DataInnerLayout({ children, className }: Props) {
  const { mdv, setMdv } = useMiniDetailView();
  useSelectEntityClickEvent((ev) => {
    setMdv(ev.detail.display);
  });

  return (
    <motion.div
      id="data-inner-layout"
      className={cn(
        'bg-background mx-2 ml-3 grid min-h-0 w-[calc(100%-10px)] grid-rows-[minmax(0,1fr)]',
        'gap-4 overflow-x-clip px-2 [grid-area:main]',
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
