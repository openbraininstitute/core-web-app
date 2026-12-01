import { isNil } from 'es-toolkit';
import { useRef, useState } from 'react';

import { Tooltip, TooltipContent, TooltipTrigger } from '@/ui/molecules/tooltip';

import type { ReactElement } from 'react';

/** Marks a control's text label, so IconTip knows when the control shows its icon alone. */
export const TIP_LABEL = { 'data-tip-label': true } as const;

const labelShown = (trigger: HTMLElement | null): boolean =>
  trigger?.querySelector('[data-tip-label]')?.checkVisibility() ?? false;

const onLeftHalf = (trigger: HTMLElement | null): boolean => {
  const box = trigger?.getBoundingClientRect();
  return isNil(box) || box.left + box.width / 2 < window.innerWidth / 2;
};

/** The control's name in a tooltip, only while its text label is hidden (an icon-only control). */
export function IconTip({
  label,
  children,
}: {
  readonly label: string;
  readonly children: ReactElement;
}) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [left, setLeft] = useState(true);
  return (
    <Tooltip
      open={open}
      onOpenChange={(next) => {
        const show = next && !labelShown(trigger.current);
        if (show) setLeft(onLeftHalf(trigger.current));
        setOpen(show);
      }}
    >
      <TooltipTrigger asChild ref={trigger}>
        {children}
      </TooltipTrigger>
      <TooltipContent
        align={left ? 'start' : 'end'}
        sideOffset={-4}
        collisionPadding={8}
        className="z-80 bg-white font-semibold text-primary-9 drop-shadow-[0_2px_8px_rgba(0,39,102,0.18)]"
        arrowClassName="bg-white"
      >
        {label}
      </TooltipContent>
    </Tooltip>
  );
}
