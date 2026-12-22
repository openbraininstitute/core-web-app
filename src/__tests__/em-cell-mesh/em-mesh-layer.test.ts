import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';

import { packMesh } from '@/features/entities/em-cell-mesh/viewer/engine/chunks';
import { EmMeshLayer } from '@/features/entities/em-cell-mesh/viewer/engine/em-mesh-layer';

import { torus } from './mesh-fixtures';

import type {
  IEmMeshHost,
  PackedMesh,
  StandIn,
} from '@/features/entities/em-cell-mesh/viewer/engine/types';

function packed(rings: number, sides: number, triangles: number): PackedMesh {
  const { positions, indices } = torus(rings, sides, { centre: [0, 0, 0] });
  return packMesh(
    positions.map((p) => p / 1000),
    null,
    indices,
    { triangles, vertices: 65535 }
  ).mesh;
}

const OFFSET = new THREE.Vector3(100, -20, 5);
const CLOSE = {
  cssPixel: 1e-3,
  pixelRatio: 2,
  forced: 'auto',
  moving: false,
  slow: false,
} as const;

/** A host as a spine view would be: a shell of two meshes a chunk, a depth pass and a front, in a group moved away. */
function shellHost() {
  const scene = new THREE.Scene();
  const shell = new THREE.Group();
  shell.position.copy(OFFSET);
  const overlay = new THREE.Group();
  overlay.position.copy(OFFSET);
  scene.add(shell, overlay);
  const depth = new THREE.MeshBasicMaterial({ colorWrite: false });
  const front = new THREE.MeshBasicMaterial();
  const unseen: THREE.Object3D[][] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const host: IEmMeshHost = {
    parents: [shell],
    overlay,
    chunkMeshes: (geometry) => {
      geometries.push(geometry);
      return [[new THREE.Mesh(geometry, depth), new THREE.Mesh(geometry, front)]];
    },
    drawUnseen: (objects) => {
      for (const o of objects) expect(o.parent).toBe(shell);
      unseen.push(objects);
    },
    invalidate: vi.fn(),
  };
  return { scene, shell, overlay, host, unseen, geometries, depth, front };
}

const meshesIn = (group: THREE.Object3D) =>
  group.children.flatMap((g) => g.children as THREE.Mesh[]);

/** The meshes' bounds in the scene, its matrices updated as a frame updates them. */
function worldBox(scene: THREE.Scene, meshes: THREE.Mesh[]): THREE.Box3 {
  scene.updateMatrixWorld();
  const box = new THREE.Box3();
  for (const m of meshes) {
    box.union((m.geometry.boundingBox as THREE.Box3).clone().applyMatrix4(m.matrixWorld));
  }
  return box;
}

describe('EmMeshLayer', () => {
  it("draws each chunk with the host's meshes, in the host's group, on one geometry", () => {
    const { scene, shell, host, depth, front } = shellHost();
    const layer = new EmMeshLayer(host);
    const standIn: StandIn = { ...packed(12, 6, 50), errorUm: 0.2 };
    const box = layer.setStandIn(standIn);

    expect(shell.children).toHaveLength(1);
    expect(shell.children[0].visible).toBe(false);
    const meshes = meshesIn(shell);
    expect(meshes).toHaveLength(2 * standIn.chunks.length);
    for (let i = 0; i < meshes.length; i += 2) {
      expect(meshes[i].material).toBe(depth);
      expect(meshes[i + 1].material).toBe(front);
      expect(meshes[i + 1].geometry).toBe(meshes[i].geometry);
      expect(meshes[i + 1].matrix.equals(meshes[i].matrix)).toBe(true);
    }
    // The torus, 49 µm out from its axis: the bounds in the group's frame, the meshes moved with the group.
    expect(box.max.x).toBeCloseTo(49, 0);
    const world = worldBox(scene, meshes);
    expect(world.min.distanceTo(box.min.clone().add(OFFSET))).toBeLessThan(1e-6);
    expect(world.max.distanceTo(box.max.clone().add(OFFSET))).toBeLessThan(1e-6);

    expect(layer.choose(CLOSE)?.choice).toEqual({ mesh: 'stand-in', reason: 'loading' });
    expect(shell.children[0].visible).toBe(true);
  });

  it('uploads the full mesh a chunk at a time, each drawn unseen in place, and shows it once all are up', () => {
    const { scene, shell, host, unseen } = shellHost();
    const layer = new EmMeshLayer(host);
    const standIn: StandIn = { ...packed(12, 6, 50), errorUm: 0.2 };
    const full = packed(48, 16, 100);
    const chunks = full.chunks.length;
    layer.setStandIn(standIn);
    const kept: number[] = [];
    const ready = vi.fn();
    layer.setFull(full, { keep: (_, i) => kept.push(i), ready });

    for (let i = 1; i < chunks; i++) {
      expect(layer.uploadSome(0)).toBe(true);
      expect(layer.upload).toMatchObject({ done: i, total: chunks });
      expect(ready).not.toHaveBeenCalled();
    }
    // Drawn unseen, then taken out until the layer is made.
    expect(unseen.at(-1)).toHaveLength(2);
    expect(shell.children).toHaveLength(1);
    expect(layer.uploadSome(0)).toBe(true);
    expect(layer.uploadSome(0)).toBe(false);
    expect(ready).toHaveBeenCalledOnce();
    expect(kept).toEqual([...Array(chunks).keys()]);
    expect(unseen).toHaveLength(chunks);

    expect(shell.children).toHaveLength(2);
    const fullMeshes = shell.children[1].children as THREE.Mesh[];
    expect(fullMeshes).toHaveLength(2 * chunks);
    const box = layer.fullBox as THREE.Box3;
    expect(box.max.x).toBeCloseTo(49, 0);
    expect(worldBox(scene, fullMeshes).max.distanceTo(box.max.clone().add(OFFSET))).toBeLessThan(
      1e-6
    );

    expect(layer.choose(CLOSE)?.choice).toEqual({ mesh: 'full', reason: 'error' });
    expect(shell.children.map((g) => g.visible)).toEqual([false, true]);
  });

  it("disposes the full mesh's geometries with a lost context, and asks for it again once restored", () => {
    const { shell, host, geometries } = shellHost();
    const layer = new EmMeshLayer(host);
    const standIn: StandIn = { ...packed(12, 6, 50), errorUm: 0.2 };
    layer.setStandIn(standIn);
    const dropped = vi.fn();
    layer.setFull(packed(48, 16, 100), { dropped });
    layer.uploadSome(0);
    const disposed = vi.fn();
    for (const g of geometries) g.addEventListener('dispose', disposed);

    layer.contextLost();
    expect(dropped).toHaveBeenCalledOnce();
    // The one chunk up so far; the stand-in stays.
    expect(disposed).toHaveBeenCalledOnce();
    expect(layer.uploading).toBe(false);
    expect(meshesIn(shell)).toHaveLength(2 * standIn.chunks.length);
    expect(layer.contextRestored()).toBe(true);
    expect(layer.contextRestored()).toBe(false);
  });

  it('takes the stand-in given as the full mesh for the whole mesh, ready at once', () => {
    const { host } = shellHost();
    const layer = new EmMeshLayer(host);
    const standIn: StandIn = { ...packed(12, 6, 50), errorUm: 0 };
    layer.setStandIn(standIn);
    const ready = vi.fn();
    layer.setFull(standIn, { ready });
    expect(ready).toHaveBeenCalledOnce();
    expect(layer.uploading).toBe(false);
    expect(layer.choose(CLOSE)?.choice).toEqual({ mesh: 'stand-in', reason: 'whole' });
  });

  it('takes everything it added out of the scene on clear', () => {
    const { shell, overlay, host } = shellHost();
    const layer = new EmMeshLayer(host);
    layer.setStandIn({ ...packed(12, 6, 50), errorUm: 0.2 });
    layer.setFull(packed(48, 16, 100));
    layer.uploadSome(Infinity);
    expect(layer.uploading).toBe(false);
    expect(shell.children).toHaveLength(2);
    expect(overlay.children).toHaveLength(2);
    layer.clear();
    expect(shell.children).toHaveLength(0);
    expect(overlay.children).toHaveLength(0);
    expect(layer.bytes).toBe(0);
    expect(layer.choose(CLOSE)).toBeNull();
  });
});
