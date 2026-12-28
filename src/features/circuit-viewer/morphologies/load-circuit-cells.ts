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
