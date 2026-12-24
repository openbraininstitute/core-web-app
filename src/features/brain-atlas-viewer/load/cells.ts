import { place } from '@/features/brain-atlas-viewer/load/surface';

import type { ICellVolume, IPlacement, TVec3 } from '@/features/brain-atlas-viewer/types';

const LONGEST_SIDE = 192;
const MARGIN = 5;
const BLUR_ROUNDS = 1;
const CHANNELS = 4;
const FULL_AT = 0.97;
const CONTRAST = 0.5;

export interface ICells {
  positions: Float32Array;
  colors: Uint16Array;
  palette: TVec3[];
}

function blurAxis(values: Float32Array, scratch: Float32Array, size: TVec3, axis: number) {
  const stride = CHANNELS * [1, size[0], size[0] * size[1]][axis];
  const length = size[axis];
  for (let i = 0; i < values.length; i += 1) {
    const at = Math.floor(i / stride) % length;
    const before = at > 0 ? values[i - stride] : 0;
    const after = at < length - 1 ? values[i + stride] : 0;
    scratch[i] = 0.25 * before + 0.5 * values[i] + 0.25 * after;
  }
  values.set(scratch);
}

function percentile(values: Float32Array, share: number): number {
  const filled = values.filter((value) => value > 0).sort();
  return filled[Math.floor(share * (filled.length - 1))] ?? 0;
}

export function splatCells(
  { positions: raw, colors, palette }: ICells,
  placement: IPlacement,
  longestSide = LONGEST_SIDE
): ICellVolume | null {
  const count = colors.length;
  if (count === 0) return null;
  const positions = place(raw, placement);
  const min: TVec3 = [Infinity, Infinity, Infinity];
  const max: TVec3 = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 1) {
    const axis = i % 3;
    min[axis] = Math.min(min[axis], positions[i]);
    max[axis] = Math.max(max[axis], positions[i]);
  }
  const extent = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2], 1e-3);
  const voxel = extent / (longestSide - 2 * MARGIN);
  const size = min.map(
    (value, axis) => Math.ceil((max[axis] - value) / voxel) + 2 * MARGIN
  ) as TVec3;
  const origin = min.map((value) => value - MARGIN * voxel) as TVec3;

  const values = new Float32Array(CHANNELS * size[0] * size[1] * size[2]);
  for (let cell = 0; cell < count; cell += 1) {
    const [r, g, b] = palette[colors[cell]];
    const at = [0, 1, 2].map((axis) => (positions[3 * cell + axis] - origin[axis]) / voxel - 0.5);
    const base = at.map(Math.floor);
    for (let corner = 0; corner < 8; corner += 1) {
      const [dx, dy, dz] = [corner & 1, (corner >> 1) & 1, corner >> 2];
      const weight =
        (dx ? at[0] - base[0] : 1 - at[0] + base[0]) *
        (dy ? at[1] - base[1] : 1 - at[1] + base[1]) *
        (dz ? at[2] - base[2] : 1 - at[2] + base[2]);
      const index = CHANNELS * (base[0] + dx + size[0] * (base[1] + dy + size[1] * (base[2] + dz)));
      values[index] += weight * r;
      values[index + 1] += weight * g;
      values[index + 2] += weight * b;
      values[index + 3] += weight;
    }
  }
  const scratch = new Float32Array(values.length);
  for (let round = 0; round < BLUR_ROUNDS; round += 1) {
    for (let axis = 0; axis < 3; axis += 1) blurAxis(values, scratch, size, axis);
  }

  const densities = new Float32Array(values.length / CHANNELS);
  for (let i = 0; i < densities.length; i += 1) densities[i] = values[CHANNELS * i + 3];
  const full = percentile(densities, FULL_AT) || 1;
  const data = new Uint8Array(values.length);
  for (let i = 0; i < densities.length; i += 1) {
    const density = densities[i];
    if (density <= 0) continue;
    for (let channel = 0; channel < 3; channel += 1) {
      data[CHANNELS * i + channel] = Math.round(values[CHANNELS * i + channel] / density);
    }
    data[CHANNELS * i + 3] = Math.round(255 * Math.min(1, density / full) ** CONTRAST);
  }
  return {
    data,
    size,
    min: origin,
    max: origin.map((value, axis) => value + size[axis] * voxel) as TVec3,
    count,
  };
}
