import type { MeshoptEncoder } from 'meshoptimizer/encoder';
import type { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import type { IBrainSurface } from '@/features/brain-atlas-viewer/types';

const FINE = { error: 0.0014, keep: 0.12, creases: 0.024 };
const COARSE = { error: 0.006, keep: 0.06, creases: 0.03 };
const LIGHT = { error: 0.0032, keep: 0.1, creases: 0.026 };
const SMALLEST_COARSE = 600;
const INT16 = 32767;
const MOST_SHORT = 65_535;

export interface IMeshTools {
  simplifier: typeof MeshoptSimplifier;
  encoder: typeof MeshoptEncoder;
}

type TShape = Pick<IBrainSurface, 'positions' | 'normals'>;

function simplify(
  simplifier: IMeshTools['simplifier'],
  { positions, normals }: TShape,
  from: Uint32Array,
  { error, keep, creases: weight }: typeof FINE
): Uint32Array {
  const creases = Float32Array.from(normals, (value) => value / INT16);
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
}

function withLevels(
  { positions, normals }: TShape,
  fine: Uint32Array,
  coarse: Uint32Array,
  encoder: IMeshTools['encoder']
): IBrainSurface {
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

export function thinSurface(
  { positions, normals, indices }: IBrainSurface,
  { simplifier, encoder }: IMeshTools
): IBrainSurface {
  const shape = { positions, normals };
  const fine = simplify(simplifier, shape, Uint32Array.from(indices), FINE);
  const coarse =
    fine.length > SMALLEST_COARSE
      ? simplify(simplifier, shape, fine.slice(), COARSE)
      : new Uint32Array(0);

  return withLevels({ positions, normals }, fine, coarse, encoder);
}

/** A lighter copy of a finished surface, with one level of detail, for the small brain cards. */
export function lightSurface(
  { positions, normals, indices, fine }: IBrainSurface,
  { simplifier, encoder }: IMeshTools
): IBrainSurface {
  const level = simplify(
    simplifier,
    { positions, normals },
    Uint32Array.from(indices.subarray(0, fine)),
    LIGHT
  );
  return withLevels({ positions, normals }, level, new Uint32Array(0), encoder);
}
