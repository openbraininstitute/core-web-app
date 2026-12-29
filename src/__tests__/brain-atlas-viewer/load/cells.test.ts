import { tableFromArrays, tableToIPC } from '@apache-arrow/es2015-esm';
import { describe, expect, it } from 'vitest';

import { readCells } from '@/features/brain-atlas-viewer/load/brain-api';
import { splatCells } from '@/features/brain-atlas-viewer/load/cells';

import type { IPlacement, TVec3 } from '@/features/brain-atlas-viewer/types';

const PLACEMENT: IPlacement = {
  axes: [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ],
  centre: [0, 0, 0],
  scale: 0.1,
};

function voxelAt(volume: NonNullable<ReturnType<typeof splatCells>>, at: TVec3) {
  const [i, j, k] = at.map((value, axis) =>
    Math.floor(
      ((value - volume.min[axis]) / (volume.max[axis] - volume.min[axis])) * volume.size[axis]
    )
  );
  const index = 4 * (i + volume.size[0] * (j + volume.size[1] * k));
  return [...volume.data.subarray(index, index + 4)];
}

describe('splatCells', () => {
  it('lights the grid where the cells are, in their colour', () => {
    const volume = splatCells(
      {
        positions: new Float32Array([-10, 0, 0, 10, 0, 0]),
        colors: new Uint16Array([0, 1]),
        palette: [
          [255, 0, 0],
          [0, 0, 255],
        ],
      },
      PLACEMENT
    );
    if (!volume) throw new Error('no volume');
    const [left, right, middle] = [
      voxelAt(volume, [-1, 0, 0]),
      voxelAt(volume, [1, 0, 0]),
      voxelAt(volume, [0, 0, 0]),
    ];
    expect(left.slice(0, 3)).toEqual([255, 0, 0]);
    expect(right.slice(0, 3)).toEqual([0, 0, 255]);
    expect(left[3]).toBeGreaterThan(0);
    expect(middle[3]).toBe(0);
    expect(volume.count).toBe(2);
  });

  it('makes no volume without cells', () => {
    const none = { positions: new Float32Array(), colors: new Uint16Array(), palette: [] };
    expect(splatCells(none, PLACEMENT)).toBeNull();
  });
});

describe('readCells', () => {
  it('gives each cell its place and the colour of its region', () => {
    const table = tableFromArrays({
      x: new Float32Array([1, 4, 7]),
      y: new Float32Array([2, 5, 8]),
      z: new Float32Array([3, 6, 9]),
      region: ['CA1', 'VISp', 'CA1'],
    });
    const bytes = tableToIPC(table).slice().buffer as ArrayBuffer;
    const cells = readCells(bytes, { CA1: '#ff0000', VISp: '#00ff00' });
    expect([...cells.positions]).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect([...cells.colors].map((color) => cells.palette[color])).toEqual([
      [255, 0, 0],
      [0, 255, 0],
      [255, 0, 0],
    ]);
  });

  it('shows the cells of a region it does not know in white', () => {
    const table = tableFromArrays({
      x: new Float32Array([1]),
      y: new Float32Array([1]),
      z: new Float32Array([1]),
      region: ['?'],
    });
    const cells = readCells(tableToIPC(table).slice().buffer as ArrayBuffer, {});
    expect(cells.palette[cells.colors[0]]).toEqual([255, 255, 255]);
  });
});
