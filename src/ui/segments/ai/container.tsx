'use client';

import { motion } from 'motion/react';
import dynamic from 'next/dynamic';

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

  if (isCollapsed) return null;

  return (
    <motion.div
      id="workspace-ai"
      {...{ [DISMISSABLE_ATTRIBUTE]: '' }}
      className={cn(
        styles.aiPanel,
        'text-primary-9 [grid-area:ai] z-[30] mb-2 mr-3 outline outline-1 outline-[#ddd] [outline-offset:-1px] bg-white [transition:none]',
        isFullscreen ? 'rounded-lg!' : 'rounded-2xl!'
      )}
      animate={{ width: '400px' }}
      initial={false}
      transition={{ duration: 0.3, ease: 'easeInOut' }}
    >
      <div className="relative flex h-full w-full flex-col overflow-visible rounded-lg">
        <HydrateWrapper key="ai-assistant">
          <AiAssistant
            section="explore"
            fullscreen={isFullscreen}
            onFullscreenToggle={() =>
              updateState(isFullscreen ? PanelState.Expanded : PanelState.Fullscreen)
            }
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          />
        </HydrateWrapper>
      </div>
    </motion.div>
  );
}

export default Container;
