'use client';

import { motion } from 'motion/react';
import dynamic from 'next/dynamic';
import { useState } from 'react';

import { IconSpinner } from '@/components/icons/spinner';
import { DISMISSABLE_ATTRIBUTE } from '@/hooks/use-dismiss-on-outside-interaction';
import { usePanelState } from '@/ui/segments/ai/hooks';
import { PanelState } from '@/ui/segments/ai/types';
import { cn } from '@/utils/css-class';
import { HydrateWrapper } from '@/wrappers/hydrate-wrapper';

import styles from '@/ui/segments/ai/container.module.css';

// loaded when the panel opens: the chat stack (KaTeX, markdown, AI SDK) is ~245 KiB gz and the panel starts collapsed
const AiAssistant = dynamic(() => import('@/features/ai-assistant'), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center" data-testid="ai-assistant-loading">
      <IconSpinner size="2em" />
    </div>
  ),
});

export function Container() {
  const { state, setState } = usePanelState();

  const isCollapsed = state === PanelState.Collapsed;
  const isFullscreen = state === PanelState.Fullscreen;

  function updateState(next: PanelState) {
    if (next === state) return;
    setState(next);
  }

  // Mounted from the first open on and only hidden when closed, so a reply keeps coming in.
  const [hasOpened, setHasOpened] = useState(!isCollapsed);
  if (!isCollapsed && !hasOpened) setHasOpened(true);
  if (!hasOpened) return null;

  return (
    <motion.div
      id="workspace-ai"
      {...{ [DISMISSABLE_ATTRIBUTE]: '' }}
      inert={isCollapsed}
      data-state={isCollapsed ? 'closed' : 'open'}
      className={cn(
        styles.aiPanel,
        'text-primary-9 [grid-area:ai] mt-3 mb-5 max-w-[calc(100vw-20px)] [transition:none]',
        isFullscreen ? 'z-50' : 'z-35'
      )}
      initial={{ width: 0, marginRight: 0 }}
      animate={
        isCollapsed
          ? { width: 0, marginRight: 0, transitionEnd: { visibility: 'hidden' } }
          : { width: 400, marginRight: 10.5, visibility: 'visible' }
      }
      transition={{ duration: 0.25, ease: 'easeInOut' }}
    >
      <div className="relative flex h-full w-full flex-col overflow-visible rounded-lg">
        <HydrateWrapper key="ai-assistant">
          <AiAssistant
            section="explore"
            open={!isCollapsed}
            fullscreen={isFullscreen}
            onFullscreenToggle={() =>
              updateState(isFullscreen ? PanelState.Expanded : PanelState.Fullscreen)
            }
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            onClose={() => updateState(PanelState.Collapsed)}
          />
        </HydrateWrapper>
      </div>
    </motion.div>
  );
}

export default Container;
