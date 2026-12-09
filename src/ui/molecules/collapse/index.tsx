'use client';

import { useEffect, useState } from 'react';

import { cn } from '@/utils/css-class';

import type { ReactNode } from 'react';

/**
 * Opens and closes its content with the height animated (CSS grid rows), then scrolls it into view.
 * `appear` animates the first showing too; `onClosed` runs once it has shut. Clips while shut or moving,
 * so a menu inside can spill out once it is open.
 */
export function Collapse({
  open,
  appear = false,
  id,
  className,
  onClosed,
  children,
}: {
  readonly open: boolean;
  readonly appear?: boolean;
  readonly id?: string;
  readonly className?: string;
  readonly onClosed?: () => void;
  readonly children: ReactNode;
}) {
  const [settled, setSettled] = useState(open && !appear);
  const [lastOpen, setLastOpen] = useState(open);
  if (lastOpen !== open) {
    setLastOpen(open);
    setSettled(false);
  }
  useEffect(() => {
    if (!open && matchMedia('(prefers-reduced-motion: reduce)').matches) onClosed?.();
  }, [open, onClosed]);
  return (
    <div
      id={id}
      className={cn(
        'grid grid-rows-[0fr] transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none data-[open=true]:grid-rows-[1fr]',
        appear && 'starting:data-[open=true]:grid-rows-[0fr]!',
        className
      )}
      data-open={open}
      inert={!open}
      onTransitionEnd={(event) => {
        if (event.target !== event.currentTarget) return;
        setSettled(open);
        if (open) event.currentTarget.scrollIntoView({ block: 'nearest' });
        else onClosed?.();
      }}
    >
      <div
        className={cn(
          'min-h-0 min-w-0',
          !open && 'overflow-hidden',
          open && !settled && 'overflow-hidden motion-reduce:overflow-visible'
        )}
      >
        {children}
      </div>
    </div>
  );
}
