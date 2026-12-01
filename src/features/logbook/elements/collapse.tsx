import { useState } from 'react';

import { cn } from '@/utils/css-class';

import type { ReactNode } from 'react';

/** Opens and closes its content with the height animated (grid rows, CSS only), first showing included; clips only while it moves. */
export function Collapse({
  open,
  id,
  className,
  children,
}: {
  readonly open: boolean;
  readonly id?: string;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  const [settled, setSettled] = useState(false);
  return (
    <div
      id={id}
      className={cn(
        'grid grid-rows-[0fr] transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none data-[open=true]:grid-rows-[1fr] starting:data-[open=true]:grid-rows-[0fr]!',
        className
      )}
      data-open={open}
      inert={!open}
      onTransitionEnd={(event) => {
        if (event.target === event.currentTarget) setSettled(open);
      }}
    >
      <div
        className={cn(
          'min-h-0',
          !(open && settled) && 'overflow-hidden motion-reduce:overflow-visible'
        )}
      >
        {children}
      </div>
    </div>
  );
}
