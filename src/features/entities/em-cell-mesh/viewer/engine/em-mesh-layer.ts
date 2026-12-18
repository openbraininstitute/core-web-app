import * as THREE from 'three';

import { chunkArrays } from './chunks';
import { type Choice, errorPixels, type ForcedMesh, MeshChooser } from './mesh-choice';

import type { Grid, IEmMeshHost, PackedChunk, PackedMesh, StandIn } from './types';

const STAND_IN_BOXES = 0x2ec4ff;
const FULL_BOXES = 0xff8a00;

/** What `setFull` tells of the full mesh's upload. */
export interface IFullCallbacks {
  /** A chunk is up: three is done with its arrays, which `keep` may take. */
  keep?(chunk: PackedChunk, index: number): void;
  /** All of it is up, and can be drawn. */
  ready?(): void;
  /** Dropped before all of it was up: by another mesh, `clear` or a lost context. */
  dropped?(): void;
}

/** A mesh's chunks as made, before they go in the scene as a layer: their meshes for each of the host's parents. */
interface IParts {
  meshes: THREE.Mesh[][];
  geometries: THREE.BufferGeometry[];
  boxes: THREE.Box3[];
}

/** One of the two meshes in the scene: a group in each of the host's parents, and the chunks' boxes. */
interface ILayer {
  groups: THREE.Group[];
  geometries: THREE.BufferGeometry[];
  boxes: THREE.LineSegments;
  /** The chunks' bounds, in the parents' frame. */
  box: THREE.Box3;
  bytes: number;
}

function chunkGeometry(chunk: PackedChunk, release: boolean): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(chunk.positions, 4);
  const normal = new THREE.BufferAttribute(chunk.normals, 4, true);
  const index = new THREE.BufferAttribute(chunk.indices, 1);
  // The full mesh is too large to keep a copy of; three draws from the GPU's.
  if (release) for (const a of [position, normal, index]) a.onUpload(releaseArray);
  geo.setAttribute('position', position);
  geo.setAttribute('normal', normal);
  geo.setIndex(index);
  const b = chunk.bounds;
  geo.boundingBox = new THREE.Box3(
    new THREE.Vector3(b[0], b[1], b[2]),
    new THREE.Vector3(b[3], b[4], b[5])
  );
  geo.boundingSphere = geo.boundingBox.getBoundingSphere(new THREE.Sphere());
  return geo;
}

/** Drop an attribute's CPU copy once it is on the GPU: `attribute.onUpload(releaseArray)`. */
export function releaseArray(this: THREE.BufferAttribute): void {
  (this as unknown as { array: null }).array = null;
}

/**
 * The chunk's grid values to µm: one scale for all three axes, so that the normals need no other matrix. Set once:
 * three need not compose it again every frame, for each of hundreds of chunks.
 */
function place(mesh: THREE.Object3D, grid: Grid, chunk: PackedChunk): void {
  mesh.matrixAutoUpdate = false;
  mesh.position.set(
    grid.origin[0] + grid.step * chunk.origin[0],
    grid.origin[1] + grid.step * chunk.origin[1],
    grid.origin[2] + grid.step * chunk.origin[2]
  );
  mesh.scale.setScalar(grid.step);
  mesh.updateMatrix();
}

/** Where a chunk's bounds are placed, as its meshes are. */
const placed = new THREE.Object3D();

function meshBytes(mesh: PackedMesh): number {
  let bytes = 0;
  for (const c of mesh.chunks) for (const a of chunkArrays(c)) bytes += a.byteLength;
  return bytes;
}

/** The edges of boxes in µm, as line segments. */
function boxLines(boxes: THREE.Box3[], color: number): THREE.LineSegments {
  const positions = new Float32Array(boxes.length * 72);
  let at = 0;
  for (const { min, max } of boxes) {
    const corner = (i: number) => [
      i & 1 ? max.x : min.x,
      i & 2 ? max.y : min.y,
      i & 4 ? max.z : min.z,
    ];
    for (const [a, b] of [
      [0, 1],
      [2, 3],
      [4, 5],
      [6, 7],
      [0, 2],
      [1, 3],
      [4, 6],
      [5, 7],
      [0, 4],
      [1, 5],
      [2, 6],
      [3, 7],
    ]) {
      positions.set(corner(a), at);
      positions.set(corner(b), at + 3);
      at += 6;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color }));
  lines.visible = false;
  return lines;
}

/** A degenerate triangle with a chunk's vertex attributes, to compile the shaders on. */
export function chunkPlaceholder(): THREE.BufferGeometry {
  return chunkGeometry(
    {
      positions: new Uint16Array(12),
      normals: new Int8Array(12),
      indices: new Uint16Array([0, 1, 2]),
      origin: [0, 0, 0],
      bounds: [0, 0, 0, 0, 0, 0],
    },
    false
  );
}

/**
 * An EM cell mesh in a host's scene: a coarse stand-in, drawn at once, and the full mesh, uploaded over several frames.
 * Each frame shows one of them (`MeshChooser`). The host says what each chunk is drawn with, and where it goes.
 *
 * Both are in chunks of 16-bit positions on a grid, which each chunk's matrix scales to µm, and 8-bit normals. Once
 * uploaded, the full mesh's arrays are let go of; a lost context drops it, and it must be given again.
 */
export class EmMeshLayer {
  private standIn: (ILayer & { data: StandIn }) | null = null;
  private full: ILayer | null = null;
  /**
   * The full mesh's chunks going up, a few a frame, before it can be drawn. Each chunk is let go of as it goes up, so
   * that its arrays go with three's copy of them.
   */
  private pending:
    | (IParts &
        IFullCallbacks & {
          grid: Grid;
          chunks: (PackedChunk | null)[];
          bytes: number;
          next: number;
          started: number | null;
        })
    | null = null;
  /** The stand-in is the whole mesh. */
  private whole = false;
  /** A lost context took the full mesh with it. */
  private lostFull = false;
  private chooser = new MeshChooser();
  private boxesShown = false;
  private progress: { done: number; total: number; ms: number } | null = null;

  constructor(private host: IEmMeshHost) {}

  /** The full mesh's bounds, in the parents' frame, once all of it is up. */
  get fullBox(): THREE.Box3 | null {
    return this.full?.box ?? null;
  }

  /** The full mesh's chunks uploaded, and how long it took from the first to the last, ms. */
  get upload(): { done: number; total: number; ms: number } | null {
    return this.progress;
  }

  get uploading(): boolean {
    return this.pending !== null;
  }

  /** The bytes on the GPU: the stand-in's and the full mesh's vertices and indices. */
  get bytes(): number {
    return (this.standIn?.bytes ?? 0) + (this.full?.bytes ?? 0);
  }

  /** Show the stand-in in place of any other; its bounds come back, in the parents' frame. */
  setStandIn(standIn: StandIn): THREE.Box3 {
    this.dropLayer(this.standIn);
    const parts = this.emptyParts();
    for (const chunk of standIn.chunks) this.chunkParts(standIn.grid, chunk, false, parts);
    this.standIn = { ...this.makeLayer(parts, STAND_IN_BOXES, meshBytes(standIn)), data: standIn };
    return this.standIn.box.clone();
  }

  /**
   * Upload the full mesh over the next frames (`uploadSome`), and draw it once all of it is up. The stand-in itself, it
   * is whole, and ready at once. Another mesh, `clear` or a lost context drops it, which `on` is told of while it is
   * going up.
   */
  setFull(mesh: PackedMesh, on: IFullCallbacks = {}): void {
    this.dropFull();
    this.whole = mesh === this.standIn?.data;
    if (this.whole) on.ready?.();
    else {
      this.pending = {
        ...on,
        ...this.emptyParts(),
        grid: mesh.grid,
        chunks: [...mesh.chunks],
        bytes: meshBytes(mesh),
        next: 0,
        started: null,
      };
    }
    this.host.invalidate();
  }

  /** Drop both meshes, as for another cell. */
  clear(): void {
    this.dropFull();
    this.whole = false;
    this.lostFull = false;
    this.dropLayer(this.standIn);
    this.standIn = null;
    this.chooser.reset();
  }

  /** three uploads the stand-in again from the arrays it keeps; the full mesh's are gone. */
  contextLost(): void {
    if (this.dropFull()) this.lostFull = true;
  }

  /** Whether the full mesh went with the context, and must be given again. */
  contextRestored(): boolean {
    const lost = this.lostFull;
    this.lostFull = false;
    return lost;
  }

  showBoxes(on: boolean): void {
    this.boxesShown = on;
    this.host.invalidate();
  }

  /** Upload chunks for up to `budgetMs`, at least one; once the last is up, the full mesh can be drawn. */
  uploadSome(budgetMs: number): boolean {
    const p = this.pending;
    if (!p) return false;
    const t0 = performance.now();
    p.started ??= t0;
    const { chunks, grid } = p;
    do {
      const index = p.next++;
      const chunk = chunks[index] as PackedChunk;
      chunks[index] = null;
      const meshes = this.chunkParts(grid, chunk, true, p);
      meshes.forEach((m, i) => {
        if (m.length > 0) this.host.parents[i].add(...m);
      });
      this.host.drawUnseen(meshes.flat());
      for (const m of meshes.flat()) m.removeFromParent();
      p.keep?.(chunk, index);
    } while (p.next < chunks.length && performance.now() - t0 < budgetMs);
    this.progress = { done: p.next, total: chunks.length, ms: performance.now() - p.started };
    if (p.next < chunks.length) return true;

    this.pending = null;
    this.full = this.makeLayer(p, FULL_BOXES, p.bytes);
    p.ready?.();
    return true;
  }

  /** Show the mesh this frame draws, and say which and why, with the stand-in's error in device pixels. */
  choose(frame: {
    /** µm a CSS pixel spans where the mesh looks largest. */
    cssPixel: number;
    pixelRatio: number;
    forced: ForcedMesh;
    moving: boolean;
    /** Moving frames of the full mesh are too slow. */
    slow: boolean;
  }): { choice: Choice; errorPx: number } | null {
    const standIn = this.standIn;
    if (!standIn) return null;
    const errorPx = errorPixels(standIn.data.errorUm, frame.cssPixel, frame.pixelRatio);
    const choice = this.chooser.choose({
      fullReady: this.full !== null,
      whole: this.whole,
      forced: frame.forced,
      errorPx,
      moving: frame.moving,
      slow: frame.slow,
    });
    const full = choice.mesh === 'full';
    this.show(standIn, !full);
    if (this.full) this.show(this.full, full);
    return { choice, errorPx };
  }

  /** Whether there was a full mesh, or one on its way up. */
  private dropFull(): boolean {
    const had = this.full !== null || this.pending !== null;
    for (const g of this.pending?.geometries ?? []) g.dispose();
    this.pending?.dropped?.();
    this.pending = null;
    this.dropLayer(this.full);
    this.full = null;
    this.progress = null;
    this.host.invalidate();
    return had;
  }

  private emptyParts(): IParts {
    return { meshes: this.host.parents.map(() => []), geometries: [], boxes: [] };
  }

  /** A mesh's chunks in the scene, hidden until a frame chooses it. */
  private makeLayer({ meshes, geometries, boxes }: IParts, color: number, bytes: number): ILayer {
    const groups = this.host.parents.map((parent, i) => {
      const group = new THREE.Group();
      group.visible = false;
      group.matrixAutoUpdate = false;
      group.matrixWorldNeedsUpdate = true;
      if (meshes[i].length > 0) group.add(...meshes[i]);
      parent.add(group);
      return group;
    });
    const lines = boxLines(boxes, color);
    this.host.overlay.add(lines);
    const box = new THREE.Box3();
    for (const b of boxes) box.union(b);
    return { groups, geometries, boxes: lines, box, bytes };
  }

  /** A chunk's meshes placed in µm, for each of the host's parents, added to `parts` with its bounds in µm. */
  private chunkParts(
    grid: Grid,
    chunk: PackedChunk,
    release: boolean,
    parts: IParts
  ): THREE.Mesh[][] {
    const geo = chunkGeometry(chunk, release);
    const meshes = this.host.chunkMeshes(geo);
    meshes.forEach((list, i) => {
      for (const m of list) place(m, grid, chunk);
      parts.meshes[i].push(...list);
    });
    parts.geometries.push(geo);
    place(placed, grid, chunk);
    parts.boxes.push((geo.boundingBox as THREE.Box3).clone().applyMatrix4(placed.matrix));
    return meshes;
  }

  private dropLayer(layer: ILayer | null): void {
    if (!layer) return;
    for (const g of layer.geometries) g.dispose();
    for (const g of layer.groups) g.removeFromParent();
    layer.boxes.geometry.dispose();
    (layer.boxes.material as THREE.Material).dispose();
    layer.boxes.removeFromParent();
  }

  private show(layer: ILayer, on: boolean): void {
    for (const g of layer.groups) g.visible = on;
    layer.boxes.visible = on && this.boxesShown;
  }
}
