/**
 * @file Loads the code that draws the cells of a circuit in 3D.
 *
 * That code is big, so it is not part of the page. We start to load it while the positions of the
 * cells are still on their way. The two load side by side, and none waits for the other.
 *
 * @example
 * useEffect(preloadCircuitCells, []); // start early, when the page opens
 *
 * const CircuitCells = await loadCircuitCells(); // take it when you draw
 */

/** Loads the 3D view of a circuit's cells, three.js included. */
export const loadCircuitCells = () => import('./circuit-cells').then((m) => m.CircuitCells);

/**
 * Loads the same code ahead, while the positions of the cells still download, and the WebGPU engine
 * where the browser has WebGPU. A failed load is ignored here: the view reports it when it draws.
 */
export function preloadCircuitCells(): void {
  loadCircuitCells().catch(() => {});
  if (navigator.gpu) import('./engine/webgpu/circuit-morphology-gpu').catch(() => {});
}
