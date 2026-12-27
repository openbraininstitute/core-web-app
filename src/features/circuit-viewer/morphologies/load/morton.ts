import { endSums, strideOf } from './packed-ends';

import type { BoxSegments, Packing } from '../types';

/** The bits per axis of a Morton code, and per pass of its sort. */
const MORTON_BITS = 10;
const SIDE = 1 << MORTON_BITS;

/** Spreads the lowest 10 bits of `bits` 3 apart. */
function spread(bits: number): number {
  let v = (bits | (bits << 16)) & 0x030000ff;
  v = (v | (v << 8)) & 0x0300f00f;
  v = (v | (v << 4)) & 0x030c30c3;
  return (v | (v << 2)) & 0x09249249;
}

/**
 * The Morton order of the points, x, y and z after one another, over the box they span: for each place in the order,
 * the index of the point there. Points of one code keep the order they came in, and points with no position sort among
 * the first.
 */
export function mortonPermutation(points: Float32Array): Uint32Array {
  const n = Math.floor(points.length / 3);
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < 3 * n; i++) {
    const k = i % 3;
    if (!Number.isFinite(points[i])) continue;
    lo[k] = Math.min(lo[k], points[i]);
    hi[k] = Math.max(hi[k], points[i]);
  }
  const scale = lo.map((least, k) => SIDE / Math.max(hi[k] - least, 1e-6));
  let codes = new Uint32Array(n);
  let order = new Uint32Array(n);
  for (let i = 0; i < n; i++) {
    let code = 0;
    for (let k = 0; k < 3; k++) {
      code |= spread(Math.min(SIDE - 1, Math.floor((points[3 * i + k] - lo[k]) * scale[k]))) << k;
    }
    codes[i] = code;
    order[i] = i;
  }
  // Sorts ten bits of the code a pass, the lowest first; each pass keeps the order of the pass before for equal bits.
  let nextCodes = new Uint32Array(n);
  let nextOrder = new Uint32Array(n);
  const starts = new Uint32Array(SIDE);
  for (let shift = 0; shift < 3 * MORTON_BITS; shift += MORTON_BITS) {
    starts.fill(0);
    for (let i = 0; i < n; i++) starts[(codes[i] >>> shift) & (SIDE - 1)]++;
    for (let b = 0, at = 0; b < SIDE; b++) {
      const count = starts[b];
      starts[b] = at;
      at += count;
    }
    for (let i = 0; i < n; i++) {
      const to = starts[(codes[i] >>> shift) & (SIDE - 1)]++;
      nextCodes[to] = codes[i];
      nextOrder[to] = order[i];
    }
    [codes, nextCodes] = [nextCodes, codes];
    [order, nextOrder] = [nextOrder, order];
  }
  return order;
}

/** Points in the Morton order (`mortonPermutation`): where each comes from, and their positions in that order. */
export interface MortonSorted {
  order: Uint32Array;
  sorted: Float32Array;
}

function gathered(points: Float32Array, from: Uint32Array): Float32Array {
  const taken = new Float32Array(3 * from.length);
  for (let to = 0; to < from.length; to++) {
    for (let k = 0; k < 3; k++) taken[3 * to + k] = points[3 * from[to] + k];
  }
  return taken;
}

/** `points`, three floats each, in the Morton order of their positions, less those with no position. */
export function mortonSorted(points: Float32Array): MortonSorted {
  const placed = new Uint32Array(Math.floor(points.length / 3));
  let count = 0;
  for (let i = 0; i < placed.length; i++) {
    if (Number.isFinite(points[3 * i] + points[3 * i + 1] + points[3 * i + 2])) placed[count++] = i;
  }
  const every = count === placed.length;
  const own = every ? points : gathered(points, placed.subarray(0, count));
  const order = mortonPermutation(own);
  const sorted = gathered(own, order);
  return { order: every ? order : order.map((i) => placed[i]), sorted };
}

/**
 * The segments, their ends packed or not, in the Morton order of their midpoints over the box they span, segments of
 * one code in the order they came. The WebGPU tier culls blocks of 64 consecutive segments by the box around each
 * block, and this order keeps those boxes small.
 */
export function mortonOrder(read: BoxSegments, { gridUm }: Packing): BoxSegments {
  const { segments, segmentCells, segmentTypes } = read;
  const n = segmentCells.length;
  if (n < 2) return read;
  // Each midpoint doubled (the sum of the ends), which gives the same order.
  const mids = new Float32Array(3 * n);
  if (segments instanceof Uint32Array) endSums(segments, gridUm, mids);
  else {
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) mids[3 * i + k] = segments[8 * i + k] + segments[8 * i + 4 + k];
    }
  }
  const order = mortonPermutation(mids);
  const stride = strideOf(segments);
  const sorted =
    segments instanceof Uint32Array ? new Uint32Array(stride * n) : new Float32Array(stride * n);
  const cells = new Uint32Array(n);
  const types = new Uint8Array(n);
  for (let to = 0; to < n; to++) {
    const from = order[to];
    for (let k = 0; k < stride; k++) sorted[stride * to + k] = segments[stride * from + k];
    cells[to] = segmentCells[from];
    types[to] = segmentTypes[from];
  }
  return { segments: sorted, segmentCells: cells, segmentTypes: types };
}
