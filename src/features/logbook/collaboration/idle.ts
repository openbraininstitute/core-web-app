import { WebSocketStatus } from '@hocuspocus/provider';
import { isNil } from 'es-toolkit';
import { useEffect } from 'react';
import { match } from 'ts-pattern';

import { BLUR_PAUSE_MS, HIDDEN_PAUSE_MS, RECHECK_MS } from '@/features/logbook/constants';
import { WindowEvent } from '@/features/logbook/types';

import type { IPausableProvider, IPauseWhenAway } from '@/features/logbook/types';

const PRESENCE = [WindowEvent.PointerDown, WindowEvent.KeyDown] as const;

/**
 * Pauses a page's socket while hidden or blurred and acked; resumes once shown and focused.
 * A socket still closing reads as connected and ignores `connect()`: `shouldConnect` makes it connect when the close ends.
 */
export function pauseWhenAway({
  socket,
  unsent,
  hiddenMs,
  blurMs,
  page = document,
  view = window,
}: IPauseWhenAway): () => void {
  if (hiddenMs <= 0 && blurMs <= 0) return () => undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let paused = false;
  let blurred = !page.hasFocus();
  const hidden = (): boolean => page.visibilityState === 'hidden';
  const inUse = (): boolean => !hidden() && page.hasFocus();
  const waitOf = (): number =>
    match({ hidden: hidden(), blurred })
      .with({ hidden: true }, () => hiddenMs)
      .with({ blurred: true }, () => blurMs)
      .otherwise(() => 0);
  const pause = (): void => {
    timer = undefined;
    if (waitOf() <= 0 || inUse()) return;
    if (unsent()) {
      timer = setTimeout(pause, RECHECK_MS);
      return;
    }
    paused = true;
    socket.disconnect();
  };
  const changed = (): void => {
    clearTimeout(timer);
    timer = undefined;
    if (paused) {
      if (!inUse()) return;
      paused = false;
      blurred = false;
      socket.shouldConnect = true;
      if (socket.status !== WebSocketStatus.Connected) void socket.connect();
    }
    const wait = waitOf();
    if (wait > 0) timer = setTimeout(pause, wait);
  };
  const onFocus = (): void => {
    blurred = false;
    changed();
  };
  const onBlur = (): void => {
    blurred = true;
    changed();
  };
  const onPresence = (): void => {
    if (paused) changed();
  };
  page.addEventListener('visibilitychange', changed);
  view.addEventListener(WindowEvent.Focus, onFocus);
  view.addEventListener(WindowEvent.Blur, onBlur);
  for (const type of PRESENCE) view.addEventListener(type, onPresence, true);
  changed();
  return () => {
    clearTimeout(timer);
    page.removeEventListener('visibilitychange', changed);
    view.removeEventListener(WindowEvent.Focus, onFocus);
    view.removeEventListener(WindowEvent.Blur, onBlur);
    for (const type of PRESENCE) view.removeEventListener(type, onPresence, true);
  };
}

export function coolWhenAcked(
  unsent: () => boolean,
  afterMs: number,
  cool: () => void
): () => void {
  let timer: ReturnType<typeof setTimeout>;
  const check = (): void => {
    if (unsent()) timer = setTimeout(check, RECHECK_MS);
    else cool();
  };
  timer = setTimeout(check, afterMs);
  return () => clearTimeout(timer);
}

export const useCoolWhenAcked = (
  unsent: () => boolean,
  afterMs: number | null,
  cool: () => void
): void =>
  useEffect(
    () => (isNil(afterMs) ? undefined : coolWhenAcked(unsent, afterMs, cool)),
    [unsent, afterMs, cool]
  );

export const usePauseWhenAway = (provider: IPausableProvider): void =>
  useEffect(
    () =>
      pauseWhenAway({
        socket: provider.configuration.websocketProvider,
        unsent: () => provider.hasUnsyncedChanges,
        hiddenMs: HIDDEN_PAUSE_MS,
        blurMs: BLUR_PAUSE_MS,
      }),
    [provider]
  );
