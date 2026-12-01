import { isNil } from 'es-toolkit';
import { useRef, useState } from 'react';

import { Tooltip, TooltipContent, TooltipTrigger } from '@/ui/molecules/tooltip';

import type { ReactElement } from 'react';

const labelShown = (trigger: HTMLElement | null): boolean =>
  (trigger?.querySelector('[data-tip-label]')?.getClientRects().length ?? 0) > 0;

const onLeftHalf = (trigger: HTMLElement | null): boolean => {
  const box = trigger?.getBoundingClientRect();
  return isNil(box) || box.left + box.width / 2 < window.innerWidth / 2;
};

/** The control's name in a tooltip while its text label is hidden; `always` for a hint that adds to the label. */
export function IconTip({
  label,
  always = false,
  children,
}: {
  readonly label: string;
  readonly always?: boolean;
  readonly children: ReactElement;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [left, setLeft] = useState(true);
  return (
    <Tooltip
      open={open}
      onOpenChange={(next) => {
        const show = next && (always || !labelShown(trigger.current));
        if (show) setLeft(onLeftHalf(trigger.current));
        setOpen(show);
      }}
    >
      <TooltipTrigger
        asChild
        ref={trigger}
        onFocus={(event) => {
          if (!event.currentTarget.matches(':focus-visible')) event.preventDefault();
        }}
      >
        {children}
      </TooltipTrigger>
      <TooltipContent
        align={left ? 'start' : 'end'}
        sideOffset={-4}
        collisionPadding={8}
        className="z-80 bg-white font-semibold text-primary-9 drop-shadow-md drop-shadow-primary-9/20"
        arrowClassName="bg-white"
      >
        {label}
      </TooltipContent>
    </Tooltip>
  );
}
