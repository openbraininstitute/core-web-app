/**
 * Runs `run` when the browser has nothing else to do, for work that can wait for the page. A
 * browser without `requestIdleCallback` runs it after 200 ms at most.
 *
 * @param timeout - the longest wait in ms: after it `run` runs even if the browser is busy
 * @returns cancels `run` while it has not run yet
 */
export function whenIdle(run: () => void, timeout: number) {
  if (typeof window.requestIdleCallback !== 'function') {
    const timer = window.setTimeout(run, Math.min(timeout, 200));
    return () => window.clearTimeout(timer);
  }
  const handle = window.requestIdleCallback(run, { timeout });
  return () => window.cancelIdleCallback(handle);
}
