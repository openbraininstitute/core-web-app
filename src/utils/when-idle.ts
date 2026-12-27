/** Runs `run` when the browser has nothing else to do, at the latest after `timeout` ms. Returns its cancel. */
export function whenIdle(run: () => void, timeout: number) {
  if (typeof window.requestIdleCallback !== 'function') {
    const timer = window.setTimeout(run, Math.min(timeout, 200));
    return () => window.clearTimeout(timer);
  }
  const handle = window.requestIdleCallback(run, { timeout });
  return () => window.cancelIdleCallback(handle);
}
