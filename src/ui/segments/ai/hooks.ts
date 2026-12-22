import { atom, useAtom } from 'jotai';
import { useCallback, useEffect, useState } from 'react';

import {
  COOKIE_MAX_AGE,
  defaultFlags,
  FEATURE_FLAGS_COOKIE,
} from '@/features/feature-flags/config';
import { AiAssistant } from '@/services/ai-agent/assistant';
import { PanelState } from '@/ui/segments/ai/types';

const panelStateAtom = atom<PanelState>(PanelState.Collapsed);
const closeConfirmOpenAtom = atom(false);

function readPanelStateFromCookie(): PanelState {
  if (typeof document === 'undefined') return PanelState.Collapsed;

  try {
    const raw = document.cookie.split('; ').find((c) => c.startsWith(`${FEATURE_FLAGS_COOKIE}=`));

    if (!raw) return PanelState.Collapsed;

    const parsed = JSON.parse(decodeURIComponent(raw.split('=')[1]));
    const value = parsed?.aiPanelState;

    if (Object.values(PanelState).includes(value)) return value;
  } catch {
    // noop
  }

  return PanelState.Collapsed;
}

function persistPanelStateToCookie(newState: PanelState) {
  try {
    const raw = document.cookie.split('; ').find((c) => c.startsWith(`${FEATURE_FLAGS_COOKIE}=`));

    const current = raw ? JSON.parse(decodeURIComponent(raw.split('=')[1])) : {};
    const merged = { ...defaultFlags, ...current, aiPanelState: newState };

    document.cookie = `${FEATURE_FLAGS_COOKIE}=${encodeURIComponent(JSON.stringify(merged))};path=/;max-age=${COOKIE_MAX_AGE};samesite=lax`;
  } catch {
    // noop
  }
}

export function usePanelState() {
  const [state, setStateInternal] = useAtom(panelStateAtom);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (!hydrated) {
      const cookieState = readPanelStateFromCookie();
      if (cookieState !== state) {
        setStateInternal(cookieState);
      }
      setHydrated(true);
    }
  }, [hydrated, state, setStateInternal]);

  const setState = useCallback(
    (next: PanelState) => {
      setStateInternal(next);
      persistPanelStateToCookie(next);
    },
    [setStateInternal]
  );

  return {
    state,
    setState,
    isCollapsed: state === PanelState.Collapsed,
    isExpanded: state === PanelState.Expanded,
    isFullscreen: state === PanelState.Fullscreen,
  };
}

/** Closes the assistant at once while it is idle, and asks first while a reply is coming in. */
export function useCloseAssistant(onClose: () => void) {
  const [confirmOpen, setConfirmOpen] = useAtom(closeConfirmOpenAtom);
  const requestClose = () => {
    if (AiAssistant.chat.status.get() === 'ready') onClose();
    else setConfirmOpen(true);
  };
  const confirmClose = () => {
    setConfirmOpen(false);
    onClose();
  };
  const cancelClose = () => setConfirmOpen(false);
  return { confirmOpen, requestClose, confirmClose, cancelClose };
}
