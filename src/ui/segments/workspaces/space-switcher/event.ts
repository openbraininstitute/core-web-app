import { useEffect, useEffectEvent } from 'react';

import { isBrowser } from '@/utils/environment';

const SpaceSwitcherEvent = {
  Open: 'OpenSpaceSwitcherEvent',
  Close: 'CloseSpaceSwitcherEvent',
} as const;

type TSpaceSwitcherEvent = (typeof SpaceSwitcherEvent)[keyof typeof SpaceSwitcherEvent];

function dispatch(name: TSpaceSwitcherEvent) {
  if (isBrowser()) window.dispatchEvent(new CustomEvent(name));
}

function useSpaceSwitcherEvent(name: TSpaceSwitcherEvent, callback: () => void) {
  const onEvent = useEffectEvent(callback);
  useEffect(() => {
    const listener = () => onEvent();
    window.addEventListener(name, listener);
    return () => window.removeEventListener(name, listener);
  }, [name]);
}

/** Opens the lab/project switcher from anywhere on the page, e.g. to change project. */
export function openSpaceSwitcher() {
  dispatch(SpaceSwitcherEvent.Open);
}

/** Closes the lab/project switcher and its panel from anywhere on the page. */
export function closeSpaceSwitcher() {
  dispatch(SpaceSwitcherEvent.Close);
}

/** Calls `open` on {@link openSpaceSwitcher}; subscribed once, whatever `open` is. */
export function useOpenSpaceSwitcherEvent(open: () => void) {
  useSpaceSwitcherEvent(SpaceSwitcherEvent.Open, open);
}

/** Calls `close` on {@link closeSpaceSwitcher}; subscribed once, whatever `close` is. */
export function useCloseSpaceSwitcherEvent(close: () => void) {
  useSpaceSwitcherEvent(SpaceSwitcherEvent.Close, close);
}
