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

    element.addEventListener('wheel', stopPinch, { passive: false });
    for (const gesture of GESTURES) {
      element.addEventListener(gesture, stopGesture, { passive: false });
    }
    return () => {
      element.removeEventListener('wheel', stopPinch);
      for (const gesture of GESTURES) element.removeEventListener(gesture, stopGesture);
    };
  }, [containerRef]);
}
