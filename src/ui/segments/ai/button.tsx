'use client';

import { useState } from 'react';
import { match } from 'ts-pattern';

import { DISMISSABLE_ATTRIBUTE } from '@/hooks/use-dismiss-on-outside-interaction';
import { AiAssistant } from '@/services/ai-agent/assistant';
import { isChatIdle } from '@/services/ai-agent/helpers';
import { usePanelState } from '@/ui/segments/ai/hooks';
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

const AssistantDot = { None: 'none', Working: 'working', Unseen: 'unseen' } as const;

/** The toolbar's AI button: opens and closes the assistant's panel. */
export function AiButton() {
  const { isCollapsed, setState } = usePanelState();
  const busy = !isChatIdle(AiAssistant.chat.status.useValue());
  const [wasBusy, setWasBusy] = useState(busy);
  const [unseen, setUnseen] = useState(false);
  if (busy !== wasBusy) {
    setWasBusy(busy);
    if (!busy && isCollapsed) setUnseen(true);
  }
  if (unseen && !isCollapsed) setUnseen(false);

  const dot = match({ busy, unseen })
    .with({ busy: true }, () => AssistantDot.Working)
    .with({ unseen: true }, () => AssistantDot.Unseen)
    .otherwise(() => AssistantDot.None);
  const label = isCollapsed ? 'Open AI Assistant' : 'Close AI Assistant';
  const hint = match(dot)
    .with(AssistantDot.Working, () => ': working')
    .with(AssistantDot.Unseen, () => ': new reply')
    .otherwise(() => '');
  return (
    <ToolbarTooltip label={`${label}${hint}`}>
      <button
        type="button"
        id="workspace-ai-button"
        {...{ [DISMISSABLE_ATTRIBUTE]: '' }}
        onClick={() => setState(isCollapsed ? PanelState.Expanded : PanelState.Collapsed)}
        aria-label={`${label}${hint}`}
        aria-expanded={!isCollapsed}
        data-testid="ai-assistant-open-button"
        className={cn(
          'relative flex h-9 shrink-0 items-center gap-1 rounded-full border px-3 text-[17px] font-bold transition select-none active:scale-95',
          isCollapsed
            ? 'text-neutral-4 hover:text-primary-9 focus-visible:text-primary-9 border-current bg-white'
            : 'border-primary-9 bg-primary-9 text-white'
        )}
      >
        AI
        <Stars />
        {dot !== AssistantDot.None && (
          <span
            data-testid="ai-assistant-dot"
            data-state={dot}
            className={cn(
              'bg-writing-dot absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full ring-2 ring-white',
              dot === AssistantDot.Working && 'animate-pulse'
            )}
          />
        )}
      </button>
    </ToolbarTooltip>
  );
}
