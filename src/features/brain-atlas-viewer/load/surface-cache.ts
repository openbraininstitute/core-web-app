import {
  bucket,
  packEntry,
  readEntry,
  unpackEntry,
  versionedKey,
  writeEntry,
} from '@/utils/asset-cache';

import type { IPlacedSurface, IPlacement } from '@/features/brain-atlas-viewer/types';

const SURFACE_VERSION = '202612241';
const SURFACE_CACHE = bucket('brain-atlas-surfaces');

interface ISurfaceHeader {
  version: string;
  placement: IPlacement;
  vertices: number;
  indices: number;
  fine: number;
  isShort: boolean;
}

export function surfaceKey(meshId: string, placement: IPlacement | null): string {
  const place = placement ? [...placement.centre, placement.scale].join('_') : 'own';
  return versionedKey(
    `https://brain-surface.invalid/${encodeURIComponent(meshId)}/${place}`,
    'made',
    SURFACE_VERSION
  );
}

export function packSurface({ surface, placement }: IPlacedSurface): Blob {
  const { positions, normals, indices, fine } = surface;
  const header: ISurfaceHeader = {
    version: SURFACE_VERSION,
    placement,
    vertices: positions.length / 3,
    indices: indices.length,
    fine,
    isShort: indices instanceof Uint16Array,
  };
  return packEntry(header, [positions, normals, indices]);
}

export function unpackSurface(buffer: ArrayBuffer): IPlacedSurface | null {
  const entry = unpackEntry<ISurfaceHeader>(buffer, SURFACE_VERSION);
  if (!entry) return null;
  const { placement, vertices, indices, fine, isShort } = entry.header;
  const Indices = isShort ? Uint16Array : Uint32Array;
  const take = (bytes: number) => {
    const at = entry.next(bytes);
    return buffer.slice(at, at + bytes);
  };
  return {
    placement,
    surface: {
      positions: new Float32Array(take(12 * vertices)),
      normals: new Int16Array(take(8 * vertices)),
      indices: new Indices(take(Indices.BYTES_PER_ELEMENT * indices)),
      fine,
    },
  };
}

export async function readSurface(key: string): Promise<IPlacedSurface | null> {
  const buffer = await readEntry(SURFACE_CACHE, key);
  return buffer && unpackSurface(buffer);
}

export async function writeSurface(key: string, placed: IPlacedSurface): Promise<void> {
  const blob = packSurface(placed);
  await writeEntry(SURFACE_CACHE, key, blob, blob.size);
}
