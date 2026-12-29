import { cross, vectorOf } from '@/features/brain-atlas-viewer/helpers';

import type {
  IAtlasPresentation,
  IBrainSurface,
  IPlacement,
  TVec3,
} from '@/features/brain-atlas-viewer/types';

const WELD_CELLS = 2 ** 17 - 1;
const SHRINK = 0.5;
const INFLATE = -0.53;
const FOLD_ROUNDS = 36;
export const INT16 = 32767;
export const MOST_SHORT = 65_535;

interface IRawMesh {
  positions: Float32Array;
  indices: Uint32Array;
}

interface INeighbours {
  starts: Uint32Array;
  list: Uint32Array;
}

export function boundsOf(positions: Float32Array): { min: TVec3; max: TVec3 } {
  const min: TVec3 = [Infinity, Infinity, Infinity];
  const max: TVec3 = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 1) {
    const axis = i % 3;
    if (positions[i] < min[axis]) min[axis] = positions[i];
    if (positions[i] > max[axis]) max[axis] = positions[i];
  }
  return { min, max };
}

export function placementOf(
  positions: Float32Array,
  { up, front }: Pick<IAtlasPresentation, 'up' | 'front'>
): IPlacement {
  const { min, max } = boundsOf(positions);
  const centre = vectorOf((axis) => (min[axis] + max[axis]) / 2);
  let radius = 0;
  for (let i = 0; i + 2 < positions.length; i += 3) {
    radius = Math.max(
      radius,
      Math.hypot(
        positions[i] - centre[0],
        positions[i + 1] - centre[1],
        positions[i + 2] - centre[2]
      )
    );
  }
  return { axes: [cross(up, front), up, front], centre, scale: radius > 0 ? 1 / radius : 1 };
}

export function place(positions: Float32Array, { axes, centre, scale }: IPlacement): Float32Array {
  const placed = new Float32Array(positions.length);
  for (let i = 0; i + 2 < positions.length; i += 3) {
    const x = (positions[i] - centre[0]) * scale;
    const y = (positions[i + 1] - centre[1]) * scale;
    const z = (positions[i + 2] - centre[2]) * scale;
    for (let row = 0; row < 3; row += 1) {
      placed[i + row] = axes[row][0] * x + axes[row][1] * y + axes[row][2] * z;
    }
  }
  return placed;
}

export function weld({ positions, indices }: IRawMesh): IRawMesh {
  const { min, max } = boundsOf(positions);
  const extent = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]) || 1;
  const seen = new Map<number, number>();
  const target = new Uint32Array(positions.length / 3);
  const kept = new Float32Array(positions.length);
  let count = 0;
  for (let i = 0; i < target.length; i += 1) {
    let key = 0;
    for (let axis = 0; axis < 3; axis += 1) {
      const cell = Math.round(((positions[3 * i + axis] - min[axis]) / extent) * WELD_CELLS);
      key = key * (WELD_CELLS + 1) + cell;
    }
    let vertex = seen.get(key);
    if (vertex === undefined) {
      vertex = count;
      seen.set(key, vertex);
      kept.set(positions.subarray(3 * i, 3 * i + 3), 3 * vertex);
      count += 1;
    }
    target[i] = vertex;
  }
  const triangles = new Uint32Array(indices.length);
  let used = 0;
  for (let i = 0; i + 2 < indices.length; i += 3) {
    const [a, b, c] = [target[indices[i]], target[indices[i + 1]], target[indices[i + 2]]];
    if (a === b || b === c || c === a) continue;
    triangles[used] = a;
    triangles[used + 1] = b;
    triangles[used + 2] = c;
    used += 3;
  }
  return { positions: kept.slice(0, 3 * count), indices: triangles.slice(0, used) };
}

function neighboursOf(vertices: number, indices: Uint32Array): INeighbours {
  const starts = new Uint32Array(vertices + 1);
  for (const vertex of indices) starts[vertex + 1] += 2;
  for (let i = 0; i < vertices; i += 1) starts[i + 1] += starts[i];
  const next = starts.slice(0, vertices);
  const list = new Uint32Array(2 * indices.length);
  for (let i = 0; i + 2 < indices.length; i += 3) {
    for (let corner = 0; corner < 3; corner += 1) {
      const vertex = indices[i + corner];
      list[next[vertex]] = indices[i + ((corner + 1) % 3)];
      list[next[vertex] + 1] = indices[i + ((corner + 2) % 3)];
      next[vertex] += 2;
    }
  }
  return { starts, list };
}

function relax(from: Float32Array, to: Float32Array, { starts, list }: INeighbours, by: number) {
  for (let vertex = 0; vertex + 1 < starts.length; vertex += 1) {
    const [start, end] = [starts[vertex], starts[vertex + 1]];
    const at = 3 * vertex;
    let x = 0;
    let y = 0;
    let z = 0;
    for (let i = start; i < end; i += 1) {
      const other = 3 * list[i];
      x += from[other];
      y += from[other + 1];
      z += from[other + 2];
    }
    const share = end > start ? by / (end - start) : 0;
    const keep = end > start ? 1 - by : 1;
    to[at] = keep * from[at] + share * x;
    to[at + 1] = keep * from[at + 1] + share * y;
    to[at + 2] = keep * from[at + 2] + share * z;
  }
}

export function smooth(
  positions: Float32Array,
  neighbours: INeighbours,
  rounds: number
): Float32Array {
  const current = positions.slice();
  const scratch = new Float32Array(positions.length);
  for (let round = 0; round < rounds; round += 1) {
    relax(current, scratch, neighbours, SHRINK);
    relax(scratch, current, neighbours, INFLATE);
  }
  return current;
}

function normalsOf(positions: Float32Array, indices: Uint32Array): Float32Array {
  const normals = new Float32Array(positions.length);
  for (let i = 0; i + 2 < indices.length; i += 3) {
    const [a, b, c] = [3 * indices[i], 3 * indices[i + 1], 3 * indices[i + 2]];
    const ux = positions[b] - positions[a];
    const uy = positions[b + 1] - positions[a + 1];
    const uz = positions[b + 2] - positions[a + 2];
    const vx = positions[c] - positions[a];
    const vy = positions[c + 1] - positions[a + 1];
    const vz = positions[c + 2] - positions[a + 2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    for (const corner of [a, b, c]) {
      normals[corner] += nx;
      normals[corner + 1] += ny;
      normals[corner + 2] += nz;
    }
  }
  for (let i = 0; i + 2 < normals.length; i += 3) {
    const length = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
    normals[i] /= length;
    normals[i + 1] /= length;
    normals[i + 2] /= length;
  }
  return normals;
}

export function signedVolume(positions: Float32Array, indices: Uint32Array): number {
  let volume = 0;
  for (let i = 0; i + 2 < indices.length; i += 3) {
    const [a, b, c] = [3 * indices[i], 3 * indices[i + 1], 3 * indices[i + 2]];
    volume +=
      positions[a] * (positions[b + 1] * positions[c + 2] - positions[b + 2] * positions[c + 1]) -
      positions[a + 1] * (positions[b] * positions[c + 2] - positions[b + 2] * positions[c]) +
      positions[a + 2] * (positions[b] * positions[c + 1] - positions[b + 1] * positions[c]);
  }
  return volume;
}

function faceOut(positions: Float32Array, indices: Uint32Array) {
  if (signedVolume(positions, indices) >= 0) return;
  for (let i = 0; i + 2 < indices.length; i += 3) {
    const second = indices[i + 1];
    indices[i + 1] = indices[i + 2];
    indices[i + 2] = second;
  }
}

function foldDepths(
  positions: Float32Array,
  normals: Float32Array,
  neighbours: INeighbours
): Float32Array {
  let ironed = positions.slice();
  let scratch = new Float32Array(positions.length);
  for (let round = 0; round < FOLD_ROUNDS; round += 1) {
    relax(ironed, scratch, neighbours, SHRINK);
    [ironed, scratch] = [scratch, ironed];
  }
  const depths = new Float32Array(positions.length / 3);
  let squares = 0;
  for (let vertex = 0; vertex < depths.length; vertex += 1) {
    const at = 3 * vertex;
    for (let axis = 0; axis < 3; axis += 1) {
      depths[vertex] += (ironed[at + axis] - positions[at + axis]) * normals[at + axis];
    }
    squares += depths[vertex] ** 2;
  }
  const spread = 2 * Math.sqrt(squares / Math.max(1, depths.length)) || 1;
  return depths.map((depth) => Math.max(-1, Math.min(1, depth / spread)));
}

export function buildSurface(mesh: IRawMesh, smoothing: number): IBrainSurface {
  const { positions: welded, indices } = weld(mesh);
  const neighbours = neighboursOf(welded.length / 3, indices);
  const positions = smooth(welded, neighbours, smoothing);
  faceOut(positions, indices);
  const normals = normalsOf(positions, indices);
  const depths = foldDepths(positions, normals, neighbours);
  const packed = new Int16Array(4 * depths.length);
  for (let vertex = 0; vertex < depths.length; vertex += 1) {
    for (let axis = 0; axis < 3; axis += 1) {
      packed[4 * vertex + axis] = Math.round(normals[3 * vertex + axis] * INT16);
    }
    packed[4 * vertex + 3] = Math.round(depths[vertex] * INT16);
  }
  return { positions, normals: packed, indices, fine: indices.length };
}
