import { DESCRIPTION_TOOLTIP_CLASS } from '@/features/scan-config/components/shared/box-class';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/ui/molecules/tooltip';
import { cn } from '@/utils/css-class';

import type { ReactNode } from 'react';

/** Says why a generate button is blocked. The span is hovered, as a disabled button ignores the pointer. */
export function BlockedGenerateTooltip({
  reason,
  children,
}: {
  reason?: string;
  children: ReactNode;
}) {
  if (!reason) return children;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="inline-flex w-full">{children}</span>
      </TooltipTrigger>
      <TooltipContent
        avoidCollisions
        hideWhenDetached
        align="center"
        side="right"
        showArrow={false}
        className={cn(DESCRIPTION_TOOLTIP_CLASS, 'whitespace-pre-line')}
      >
        {reason}
      </TooltipContent>
    </Tooltip>
  );
}
