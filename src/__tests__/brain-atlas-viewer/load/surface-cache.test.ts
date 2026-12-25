// @vitest-environment node
import { describe, expect, it } from 'vitest';

import {
  packSurface,
  surfaceKey,
  unpackSurface,
} from '@/features/brain-atlas-viewer/load/surface-cache';
import { packEntry } from '@/utils/asset-cache';

import type { IPlacedSurface, IPlacement } from '@/features/brain-atlas-viewer/types';

const placement = { centre: [1, 2, 3], scale: 0.5 } as unknown as IPlacement;

const placed = (Indices: typeof Uint16Array | typeof Uint32Array): IPlacedSurface => ({
  placement,
  surface: {
    positions: Float32Array.of(0, 0, 0, 1, 0, 0, 0, 1, 0),
    normals: Int16Array.of(0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0),
    indices: Indices.of(0, 1, 2),
    fine: 3,
  },
});

const bytesOf = (blob: Blob) => new Response(blob).arrayBuffer();

describe('the kept surfaces', () => {
  it.each([Uint16Array, Uint32Array])('come back as they were put away', async (Indices) => {
    const surface = placed(Indices);
    expect(unpackSurface(await bytesOf(packSurface(surface)))).toEqual(surface);
  });

  it('are made again when another version made them', async () => {
    const other = packEntry({ version: 'other' }, []);
    expect(unpackSurface(await bytesOf(other))).toBeNull();
  });

  it('are kept apart by mesh and by place', () => {
    const keys = [surfaceKey('a', null), surfaceKey('b', null), surfaceKey('a', placement)];
    expect(new Set(keys).size).toBe(3);
  });
});
