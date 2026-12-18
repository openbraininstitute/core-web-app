'use client';

import { DISMISSABLE_ATTRIBUTE } from '@/hooks/use-dismiss-on-outside-interaction';
import { useDefaultBreakpoint } from '@/ui/hooks/create-break-point';
import { usePanelState } from '@/ui/segments/ai/hooks';
import { PanelState } from '@/ui/segments/ai/types';
import { cn } from '@/utils/css-class';

/** A round toolbar button, sized for the breakpoint. */
export const TOOLBAR_CIRCLE =
  'flex shrink-0 items-center justify-center rounded-full transition-all select-none active:scale-95';
export const TOOLBAR_CIRCLE_SIZE = { xl: 'size-12', other: 'size-10' } as const;
/** A round toolbar button at rest: white with a light navy ring. */
export const TOOLBAR_CIRCLE_IDLE =
  'border-primary-9/30 hover:border-primary-9 border-[1.5px] bg-white hover:bg-[#f4f7fc]';

/** The toolbar's AI button: opens and closes the assistant's panel. */
export function AiButton() {
  const { isCollapsed, setState } = usePanelState();
  const breakpoint = useDefaultBreakpoint();
  return (
    <button
      type="button"
      id="workspace-ai-button"
      {...{ [DISMISSABLE_ATTRIBUTE]: '' }}
      onClick={() => setState(isCollapsed ? PanelState.Expanded : PanelState.Collapsed)}
      aria-label={isCollapsed ? 'Open the AI assistant' : 'Close the AI assistant'}
      aria-expanded={!isCollapsed}
      title="OBI Assistant"
      data-testid="ai-assistant-open-button"
      className={cn(
        TOOLBAR_CIRCLE,
        'font-bold tracking-[0.5px]',
        breakpoint === 'xl'
          ? cn(TOOLBAR_CIRCLE_SIZE.xl, 'text-[15px]')
          : cn(TOOLBAR_CIRCLE_SIZE.other, 'text-[13px]'),
        isCollapsed
          ? cn('text-primary-9', TOOLBAR_CIRCLE_IDLE)
          : 'bg-primary-9 hover:bg-primary-8 text-white shadow-md hover:shadow-[0_4px_14px_rgba(0,39,102,0.35)]'
      )}
    >
      AI
    </button>
  );
}
