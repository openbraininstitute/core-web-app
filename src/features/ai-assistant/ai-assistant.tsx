'use client';

import {
  CloseOutlined,
  ExpandAltOutlined,
  SettingOutlined,
  ShrinkOutlined,
} from '@ant-design/icons';
import { Button } from 'antd';
import { AnimatePresence, motion } from 'motion/react';
import React from 'react';

import { useDismissOnOutsideInteraction } from '@/hooks/use-dismiss-on-outside-interaction';
import { useAiAssistant } from '@/services/ai-agent/assistant';
import { classNames } from '@/util/utils';

import Chat from './chat';
import History from './history';
import { AiContextProvider, MINIMAL_PANEL_SIZE, useIsDragging, usePanelWidth } from './hooks';
import { IconHistory } from './icons/history';
import { IconNewChat } from './icons/new-chat';
import PanelSplitter from './panel-splitter';
import Settings from './settings';

import type { TAppUInterfaceSection } from '@/utils/key-builder';

import styles from './ai-assistant.module.css';

interface AiAssistantProps {
  className?: string;
  fullscreen: boolean;
  section: TAppUInterfaceSection;
  containerRef?: (el: HTMLDivElement | null) => void;
  onFullscreenToggle?: () => void;
  onClose?: () => void;
  disabled?: boolean;
  /** Fill the box it is in (a phone's floating window), which grows itself rather than going fullscreen. */
  fill?: boolean;
}

type AssistantTab = 'chat' | 'history' | 'settings';

export default function AiAssistant({
  className,
  fullscreen,
  section,
  containerRef,
  onFullscreenToggle,
  onClose,
  disabled,
  fill = false,
}: AiAssistantProps) {
  const { panelWidth } = usePanelWidth();
  const isDragging = useIsDragging();
  const [tab, setTab] = React.useState<AssistantTab>('chat');
  const [confirmCloseOpen, setConfirmCloseOpen] = React.useState(false);

  React.useEffect(() => {
    if (!confirmCloseOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setConfirmCloseOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirmCloseOpen]);
  const assistant = useAiAssistant();
  const threadId = assistant.threadId.useValue();
  const isEmptyThread = assistant.isEmptyThread.useValue();
  const status = assistant.chat.status.useValue();

  const refetchSuggestionsRef = React.useRef<(() => void) | null>(null);
  const clearSuggestionsRef = React.useRef<(() => void) | null>(null);

  const handleNewChat = async () => {
    setTab('chat');
    clearSuggestionsRef.current?.();
    refetchSuggestionsRef.current?.();
    if (status !== 'ready') {
      await assistant.chat.stop();
    }
    if (!isEmptyThread) {
      assistant.threadId.set(undefined);
      await assistant.createThread();
    }
  };

  const toggleTab = (next: Exclude<AssistantTab, 'chat'>) => {
    setTab((current) => (current === next ? 'chat' : next));
  };

  const asFullscreen = fullscreen && !fill;
  // Esc only steps back (inner view, then fullscreen); collapsing is left to the collapse button
  const panelRef = useDismissOnOutsideInteraction<HTMLDivElement>({
    enabled: tab !== 'chat' || (fullscreen && Boolean(onFullscreenToggle)),
    onEscape: () => {
      if (tab !== 'chat') setTab('chat');
      else onFullscreenToggle?.();
    },
  });

  const animationProps = {
    position: asFullscreen ? 'fixed' : 'absolute',
    height: asFullscreen ? 'calc(100vh - 1rem)' : '100%',
    top: asFullscreen ? '0.5rem' : 0,
    right: asFullscreen ? '10px' : 0,
  } as const;

  return (
    <AiContextProvider section={section}>
      <div
        ref={containerRef}
        className={classNames(className, styles.aiAssistant, 'rounded-xl! border-0!')}
      >
        <motion.div
          ref={panelRef}
          className={classNames(styles.overlay, panelWidth > MINIMAL_PANEL_SIZE && styles.shadow)}
          initial={{ opacity: 0, width: 0, ...animationProps }}
          animate={{
            opacity: 1,
            width: fill ? '100%' : fullscreen ? 'calc(100vw - 20px)' : `${panelWidth}px`,
            ...animationProps,
          }}
          exit={{ opacity: 0, width: 0 }}
          transition={isDragging ? { duration: 0 } : { duration: 0.25, ease: 'easeInOut' }}
        >
          <div className={styles.header}>
            <nav className={styles.headerNav}>
              <button
                type="button"
                className={classNames(styles.navBtn, styles.newChatBtn)}
                onClick={handleNewChat}
                aria-label="New Chat"
                title="New Chat"
                data-testid="ai-assistant-new-chat-button"
              >
                <IconNewChat />
              </button>
              <button
                type="button"
                className={classNames(
                  styles.navBtn,
                  styles.historyBtn,
                  tab === 'history' && styles.navBtnActive
                )}
                onClick={() => toggleTab('history')}
                aria-label="History"
                title="History"
                data-testid="ai-assistant-history-button"
              >
                <IconHistory />
              </button>
              <button
                type="button"
                className={classNames(
                  styles.navBtn,
                  styles.settingsBtn,
                  tab === 'settings' && styles.navBtnActive
                )}
                onClick={() => toggleTab('settings')}
                aria-label="Settings"
                title="Settings"
                data-testid="ai-assistant-settings-button"
              >
                <SettingOutlined />
              </button>
            </nav>

            <div className={styles.headerTitle}>OBI assistant</div>

            <div className={styles.headerActions}>
              {onFullscreenToggle && (
                <button
                  type="button"
                  onClick={onFullscreenToggle}
                  className={classNames(styles.headerBtn, styles.fullscreenBtn)}
                  aria-label={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                  disabled={disabled}
                  title={fullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                >
                  {fullscreen ? (
                    <ShrinkOutlined className={styles.mirrorY} />
                  ) : (
                    <ExpandAltOutlined className={styles.mirrorY} />
                  )}
                </button>
              )}
              {onClose && (
                <button
                  type="button"
                  // a phone's floating window just folds away (the user asked): asked only while a reply is still
                  // being written, which closing would cut off
                  onClick={() =>
                    fill && status === 'ready' ? onClose?.() : setConfirmCloseOpen(true)
                  }
                  className={classNames(styles.headerBtn, styles.collapseBtn)}
                  aria-label="Close"
                  title="Close"
                  data-testid="ai-assistant-close-button"
                >
                  <CloseOutlined />
                </button>
              )}
            </div>
          </div>

          <div className={styles.contentWrapper}>
            <Chat
              className={styles.content}
              threadId={threadId}
              onRefetchSuggestions={(fn) => {
                refetchSuggestionsRef.current = fn;
              }}
              onClearSuggestions={(fn) => {
                clearSuggestionsRef.current = fn;
              }}
            />

            <AnimatePresence>
              {tab === 'history' && (
                <motion.div
                  className={styles.historyOverlay}
                  initial={{ opacity: 0, scale: 0.985, y: 200 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.985, y: 200 }}
                  transition={{ duration: 0.22, ease: 'easeOut' }}
                >
                  <History onBack={() => setTab('chat')} />
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {tab === 'settings' && (
                <motion.div
                  className={styles.historyOverlay}
                  initial={{ opacity: 0, scale: 0.985, y: 200 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.985, y: 200 }}
                  transition={{ duration: 0.22, ease: 'easeOut' }}
                >
                  <Settings onBack={() => setTab('chat')} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {confirmCloseOpen && (
            <div className={styles.confirmBackdrop}>
              <div className={styles.confirmCard} role="alertdialog" aria-label="Close assistant">
                <span>Do you want to close the assistant?</span>
                {status !== 'ready' && (
                  <p className={styles.confirmText}>
                    A response is still being generated. Closing now may cause data loss.
                  </p>
                )}
                <div className={styles.confirmActions}>
                  <Button onClick={() => setConfirmCloseOpen(false)}>Cancel</Button>
                  <Button
                    danger
                    type="primary"
                    data-testid="ai-assistant-close-confirm"
                    onClick={() => {
                      setConfirmCloseOpen(false);
                      onClose?.();
                    }}
                  >
                    Close
                  </Button>
                </div>
              </div>
            </div>
          )}

          {!fullscreen && <PanelSplitter />}
        </motion.div>
      </div>
    </AiContextProvider>
  );
}
