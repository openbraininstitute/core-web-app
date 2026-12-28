import { type RefObject, useEffect } from 'react';

const GESTURES = ['gesturestart', 'gesturechange', 'gestureend'];

export function usePinchGuard(containerRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    const stopPinch = (event: WheelEvent) => {
      if (event.ctrlKey || event.metaKey) event.preventDefault();
    };
    const stopGesture = (event: Event) => event.preventDefault();

    const listening = new AbortController();
    const options = { passive: false, signal: listening.signal };
    element.addEventListener('wheel', stopPinch, options);
    for (const gesture of GESTURES) element.addEventListener(gesture, stopGesture, options);
    return () => listening.abort();
  }, [containerRef]);
}
