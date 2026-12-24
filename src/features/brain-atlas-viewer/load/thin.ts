import type { MeshoptEncoder } from 'meshoptimizer/encoder';
import type { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import type { IBrainSurface } from '@/features/brain-atlas-viewer/types';

const FINE = { error: 0.0014, keep: 0.12, creases: 0.024 };
const COARSE = { error: 0.006, keep: 0.06, creases: 0.03 };
const SMALLEST_COARSE = 600;
const INT16 = 32767;
const MOST_SHORT = 65_535;

export interface IMeshTools {
  simplifier: typeof MeshoptSimplifier;
  encoder: typeof MeshoptEncoder;
}

export function thinSurface(
  { positions, normals, indices }: IBrainSurface,
  { simplifier, encoder }: IMeshTools
): IBrainSurface {
  const creases = Float32Array.from(normals, (value) => value / INT16);
  const simplify = (from: Uint32Array, { error, keep, creases: weight }: typeof FINE) => {
    const most = 3 * Math.floor((from.length * keep) / 3);
    const [simple] = simplifier.simplifyWithAttributes(
      from,
      positions,
      3,
      creases,
      4,
      [weight, weight, weight, weight],
      null,
      most,
      error,
      ['ErrorAbsolute']
    );
    return simple;
  };
  const fine = simplify(Uint32Array.from(indices), FINE);
  const coarse =
    fine.length > SMALLEST_COARSE ? simplify(fine.slice(), COARSE) : new Uint32Array(0);

  const [remap, vertices] = encoder.reorderMesh(fine, true, false);
  const Indices = vertices > MOST_SHORT ? Uint32Array : Uint16Array;
  const both = new Indices(fine.length + coarse.length);
  both.set(fine);
  both.set(
    coarse.map((vertex) => remap[vertex]),
    fine.length
  );
  const kept = { positions: new Float32Array(3 * vertices), normals: new Int16Array(4 * vertices) };
  for (let vertex = 0; vertex < remap.length; vertex += 1) {
    const at = remap[vertex];
    if (at >= vertices) continue;
    kept.positions.set(positions.subarray(3 * vertex, 3 * vertex + 3), 3 * at);
    kept.normals.set(normals.subarray(4 * vertex, 4 * vertex + 4), 4 * at);
  }
  return { ...kept, indices: both, fine: fine.length };
}
