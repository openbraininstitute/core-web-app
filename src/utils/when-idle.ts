/**
 * @file Runs something when the browser has nothing else to do.
 *
 * Use it for work that is nice to have but not urgent, like loading a panel the user may open
 * later. The page stays fast, because this work waits for its turn.
 *
 * @example
 * // load the panel when the browser is free, after 3 seconds at the latest
 * const cancel = whenIdle(() => loadPanel(), 3000);
 */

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
