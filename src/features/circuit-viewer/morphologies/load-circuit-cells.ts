export const loadCircuitCells = () => import('./circuit-cells').then((m) => m.CircuitCells);

export function preloadCircuitCells(): void {
  loadCircuitCells().catch(() => {});
  if (navigator.gpu) import('./engine/webgpu/circuit-morphology-gpu').catch(() => {});
}
