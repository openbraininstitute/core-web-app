import { useState } from 'react';

import { Tooltip, TooltipContent, TooltipTrigger } from '@/ui/molecules/tooltip';

import type { ReactElement, SyntheticEvent } from 'react';

type TToolbarTooltipProps = {
  label: string;
  hidden?: boolean;
  /** Show the label only while the child's text is cut short. */
  truncatedOnly?: boolean;
  children: ReactElement;
};

function isTruncated(element: HTMLElement) {
  return [element, ...element.children].some((el) => el.scrollWidth > el.clientWidth);
}

/** The hover label shared by the toolbar's items. */
export function ToolbarTooltip({
  label,
  hidden = false,
  truncatedOnly = false,
  children,
}: TToolbarTooltipProps) {
  const [truncated, setTruncated] = useState(false);
  const measure = (event: SyntheticEvent<HTMLElement>) =>
    setTruncated(isTruncated(event.currentTarget));

  return (
    <Tooltip>
      <TooltipTrigger
        asChild
        onPointerEnter={truncatedOnly ? measure : undefined}
        onFocus={truncatedOnly ? measure : undefined}
      >
        {children}
      </TooltipTrigger>
      {!hidden && (!truncatedOnly || truncated) && (
        <TooltipContent
          avoidCollisions
          side="bottom"
          sideOffset={1}
          collisionPadding={{ bottom: 20 }}
          className="text-primary-8 max-w-[200px] bg-white text-base font-bold text-balance wrap-anywhere shadow-lg"
          arrowClassName="bg-white"
        >
          {label}
        </TooltipContent>
      )}
    </Tooltip>
  );
}
