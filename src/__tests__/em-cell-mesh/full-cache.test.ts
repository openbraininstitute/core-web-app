// @vitest-environment node
import { MeshoptDecoder } from 'meshoptimizer/decoder';
import { MeshoptEncoder } from 'meshoptimizer/encoder';
import { beforeAll, describe, expect, it } from 'vitest';

import { packMesh } from '@/features/entities/em-cell-mesh/viewer/engine/chunks';
import {
  decodeFull,
  encodeChunk,
  encodeFull,
  FULL_VERSION,
} from '@/features/entities/em-cell-mesh/viewer/engine/full-cache';

import { torus } from './mesh-fixtures';

import type { Vec3 } from '@/features/entities/em-cell-mesh/viewer/engine/types';

beforeAll(async () => {
  await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
});

/** A chunk's triangles, each from its smallest corner: the index codec may start a triangle at another. */
function triangles(indices: Uint16Array): string[] {
  const out: string[] = [];
  for (let t = 0; t < indices.length; t += 3) {
    const tri = [indices[t], indices[t + 1], indices[t + 2]];
    const k = tri.indexOf(Math.min(...tri));
    out.push([0, 1, 2].map((i) => tri[(k + i) % 3]).join(','));
  }
  return out.sort();
}

describe('the full mesh cache', () => {
  const { positions, indices } = torus(200, 100, { centre: [0, 0, 0] });
  const mesh = {
    ...packMesh(
      positions.map((p) => p / 1000),
      null,
      indices,
      { triangles: 8000, vertices: 65535 }
    ).mesh,
    centre: [512, 300, 81] as Vec3,
  };

  it('gives back the packed mesh it was given, smaller', async () => {
    const { chunks, ...rest } = mesh;
    const encoded = chunks.map((c) => encodeChunk(MeshoptEncoder, c));
    const buffer = await encodeFull(rest, encoded).arrayBuffer();
    const raw = chunks.reduce(
      (n, c) => n + c.positions.byteLength + c.normals.byteLength + c.indices.byteLength,
      0
    );
    expect(buffer.byteLength).toBeLessThan(raw / 2);
    const back = decodeFull(MeshoptDecoder, buffer);
    expect(back).toMatchObject(rest);
    expect(back?.centre).toEqual([512, 300, 81]);
    back?.chunks.forEach((c, i) => {
      expect(c.origin).toEqual(chunks[i].origin);
      expect(c.bounds).toEqual(chunks[i].bounds);
      expect(c.positions).toEqual(chunks[i].positions);
      expect(c.normals).toEqual(chunks[i].normals);
      expect(triangles(c.indices)).toEqual(triangles(chunks[i].indices));
    });
  });

  it('reads an entry stored without the centre, as before it was kept', async () => {
    const { chunks, centre: _, ...rest } = mesh;
    const encoded = chunks.map((c) => encodeChunk(MeshoptEncoder, c));
    const back = decodeFull(MeshoptDecoder, await encodeFull(rest, encoded).arrayBuffer());
    expect(back?.triangles).toBe(mesh.triangles);
    expect(back?.centre).toBeUndefined();
  });

  it('gives back nothing from an entry of another version', async () => {
    const { chunks, ...rest } = mesh;
    const buffer = await encodeFull(
      rest,
      chunks.map((c) => encodeChunk(MeshoptEncoder, c))
    ).arrayBuffer();
    const length = new DataView(buffer).getUint32(0, true);
    const json = new TextDecoder().decode(new Uint8Array(buffer, 4, length));
    const other = new TextEncoder().encode(
      json.replace(FULL_VERSION, 'pack-0'.padEnd(FULL_VERSION.length))
    );
    new Uint8Array(buffer, 4, length).set(other);
    expect(decodeFull(MeshoptDecoder, buffer)).toBeNull();
  });
});
