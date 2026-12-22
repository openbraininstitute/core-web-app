'use client';

import { DISMISSABLE_ATTRIBUTE } from '@/hooks/use-dismiss-on-outside-interaction';
import { useCloseAssistant, usePanelState } from '@/ui/segments/ai/hooks';
import { PanelState } from '@/ui/segments/ai/types';
import { ToolbarTooltip } from '@/ui/segments/workspaces/toolbar-tooltip';
import { cn } from '@/utils/css-class';

const STAR = 'M0-1C.12-.3 .3-.12 1 0C.3 .12 .12 .3 0 1C-.12 .3-.3 .12-1 0C-.3-.12-.12-.3 0-1Z';
const STARS = [
  { x: 9.5, y: 12.5, r: 8.5 },
  { x: 19.5, y: 5.5, r: 4 },
  { x: 18.5, y: 19.5, r: 3.3 },
];

function Stars() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5 fill-current">
      {STARS.map(({ x, y, r }) => (
        <path key={`${x}-${y}`} d={STAR} transform={`translate(${x} ${y}) scale(${r})`} />
      ))}
    </svg>
  );
}

/** The toolbar's AI button: opens and closes the assistant's panel. */
export function AiButton() {
  const { isCollapsed, setState } = usePanelState();
  const { requestClose } = useCloseAssistant(() => setState(PanelState.Collapsed));
  const label = isCollapsed ? 'Open AI Assistant' : 'Close AI Assistant';
  return (
    <ToolbarTooltip label={label}>
      <button
        type="button"
        id="workspace-ai-button"
        {...{ [DISMISSABLE_ATTRIBUTE]: '' }}
        onClick={() => (isCollapsed ? setState(PanelState.Expanded) : requestClose())}
        aria-label={label}
        aria-expanded={!isCollapsed}
        data-testid="ai-assistant-open-button"
        className={cn(
          'flex h-9 shrink-0 items-center gap-1 rounded-full border px-3 text-[17px] font-bold transition select-none active:scale-95',
          isCollapsed
            ? 'text-neutral-4 hover:text-primary-9 focus-visible:text-primary-9 border-current bg-white'
            : 'border-primary-9 bg-primary-9 text-white'
        )}
      >
        AI
        <Stars />
      </button>
    </ToolbarTooltip>
  );
}
