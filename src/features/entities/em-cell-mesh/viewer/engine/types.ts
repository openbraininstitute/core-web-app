import type * as THREE from 'three';
import type { IFullCallbacks } from './em-mesh-layer';

export type Vec3 = [number, number, number];

/** Positions on a grid, around the mesh's centre: µm = origin + step × value, with one step for all three axes. */
export interface Grid {
  origin: Vec3;
  step: number;
}

/** What the decode worker hands over: the whole mesh, recentred, in µm or on its grid. */
export interface DecodedMesh {
  /** x, y, z per vertex: values on `grid` where it fits 16 bits, else µm around the centre. */
  positions: Uint16Array | Float32Array;
  /** Set exactly when the positions are grid values. */
  grid: Grid | null;
  indices: Uint32Array;
  /** µm around the centre. */
  bounds: { min: Vec3; max: Vec3 };
  /** The bits Draco quantised the positions to; null where it didn't, or the file isn't Draco. */
  dracoBits: number | null;
  /** The centre, µm in the file's frame; null for a mesh cached without it. */
  centre: Vec3 | null;
}

/** A chunk of a packed mesh: its own vertices, at most 65,535, so that its indices fit 16 bits. */
export interface PackedChunk {
  /** x, y, z and an unused w per vertex: grid values from `origin`. */
  positions: Uint16Array;
  /** x, y, z and an unused w per vertex: the unit normal × 127. */
  normals: Int8Array;
  indices: Uint16Array;
  /** The grid values of the chunk's own zero. */
  origin: Vec3;
  /** The chunk's vertices' extent in grid values from `origin`: min x, y, z, then max x, y, z. */
  bounds: [number, number, number, number, number, number];
}

/** A mesh split into chunks and packed for the GPU: 12 bytes a vertex and 2 an index. */
export interface PackedMesh {
  grid: Grid;
  chunks: PackedChunk[];
  triangles: number;
  /** The vertices in all chunks, those on chunk borders counted in each. */
  vertices: number;
  /** The vertices the triangles use, each counted once. */
  distinctVertices: number;
  /** As on `DecodedMesh`; missing where it was cached without it. */
  centre?: Vec3 | null;
}

/** A coarse copy of the mesh, drawn wherever its error is under a pixel. */
export interface StandIn extends PackedMesh {
  /** How far the simplification may have moved the surface, µm. */
  errorUm: number;
}

export interface Timing {
  step: string;
  ms: number;
}

/** The scene an `EmMeshLayer` draws in: what each chunk is drawn with, and where. */
export interface IEmMeshHost {
  /** The groups a chunk's meshes go in, all in one frame: µm, around the mesh's centre. */
  readonly parents: readonly THREE.Object3D[];
  /** Where the chunks' boxes go, in the parents' frame. */
  readonly overlay: THREE.Object3D;
  /** The meshes a chunk is drawn with, on its geometry: for each of `parents`, those that go in it. */
  chunkMeshes(geometry: THREE.BufferGeometry): THREE.Mesh[][];
  /** Draw `objects`, which are in the scene, where nothing is seen: so that they go up to the GPU. */
  drawUnseen(objects: THREE.Object3D[]): void;
  invalidate(): void;
}

/** What `useEmMesh` loads a mesh into. */
export interface IEmMeshTarget {
  setStandIn(standIn: StandIn): void;
  setFull(mesh: PackedMesh, on?: IFullCallbacks): void;
  /** Drop both meshes, as for another cell. */
  clear(): void;
  /** Settles once the view is seen. */
  seen(): Promise<void>;
  /** The context was restored without the full mesh, which must be built again; absent where the host remounts. */
  onRebuildNeeded?(listener: () => void): () => void;
  onContextChange(listener: (lost: boolean) => void): () => void;
}
