/**
 * The pack's view part and full spines into meshes in the view's frame: µm around `origin`. Spines come one after
 * another along the branches, so those merged into a chunk lie near one another, and a chunk's box stays small.
 */
import { copyOut, type DracoModule } from '@/features/entities/em-cell-mesh/viewer/engine/decode';
import { vertexNormals } from '@/features/viewer-3d/engine/normals';

import { PackFormatError, PartReader, tableColumn } from './format';

import type {
  TPackLayout,
  TPlacement,
  TSpineChunk,
  TSpinyView,
  TStoredMesh,
  TSurface,
  TVec3,
} from '../types';

/** How a mesh is stored in the pack: Draco, or as it is. */
const MeshCodec = { Draco: 0, Raw: 1 } as const;

/** Most vertices of a mesh with 16-bit indices: WebGL 2 keeps index 65535 to restart a primitive. */
export const CHUNK_VERTICES = 65535;

function decodeDracoMesh(draco: DracoModule, bytes: Uint8Array): TStoredMesh {
  const data = new Int8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoder = new draco.Decoder();
  const mesh = new draco.Mesh();
  try {
    const status = decoder.DecodeArrayToMesh(data, data.byteLength, mesh);
    if (!status.ok() || mesh.ptr === 0) throw new PackFormatError(`Draco: ${status.error_msg()}`);
    const n = mesh.num_points();
    const indices = copyOut(draco, Uint32Array, mesh.num_faces() * 3, (size, ptr) =>
      decoder.GetTrianglesUInt32Array(mesh, size, ptr)
    );
    const read = (type: number): Float32Array | null => {
      const id = decoder.GetAttributeId(mesh, type);
      if (id < 0) return null;
      const attribute = decoder.GetAttribute(mesh, id);
      return copyOut(draco, Float32Array, n * 3, (size, ptr) =>
        decoder.GetAttributeDataArrayForAllPoints(mesh, attribute, draco.DT_FLOAT32, size, ptr)
      );
    };
    const positions = read(draco.POSITION);
    if (!positions) throw new PackFormatError('Draco mesh without positions');
    return { positions, normals: read(draco.NORMAL), indices };
  } finally {
    draco.destroy(mesh);
    draco.destroy(decoder);
  }
}

export function decodeRawMesh(bytes: Uint8Array, withNormals: boolean): TStoredMesh {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const v = view.getUint32(0, true);
  const i = view.getUint32(4, true);
  const length = 8 + v * 12 * (withNormals ? 2 : 1) + i * 4;
  if (length > bytes.byteLength) throw new PackFormatError('raw mesh cut short');
  const copy = (at: number, bytesLong: number) =>
    bytes.slice(at, at + bytesLong).buffer as ArrayBuffer;
  const positions = new Float32Array(copy(8, v * 12));
  const normals = withNormals ? new Float32Array(copy(8 + v * 12, v * 12)) : null;
  const indices = new Uint32Array(copy(8 + v * 12 * (withNormals ? 2 : 1), i * 4));
  return { positions, normals, indices };
}

export function decodeStored(
  draco: DracoModule,
  bytes: Uint8Array,
  codec: number,
  withNormals: boolean
): TStoredMesh {
  return codec === MeshCodec.Draco
    ? decodeDracoMesh(draco, bytes)
    : decodeRawMesh(bytes, withNormals);
}

/** `v` rotated by the unit quaternion `q`. */
export function rotate(q: TPlacement['rotation'], x: number, y: number, z: number): TVec3 {
  const [qx, qy, qz, qw] = q;
  const cx = qy * z - qz * y + qw * x;
  const cy = qz * x - qx * z + qw * y;
  const cz = qx * y - qy * x + qw * z;
  return [x + 2 * (qy * cz - qz * cy), y + 2 * (qz * cx - qx * cz), z + 2 * (qx * cy - qy * cx)];
}

/** A vector, made unit, as four 8-bit normals' bytes, the fourth 0. */
function writeNormal(out: Int8Array, at: number, x: number, y: number, z: number): void {
  const l = Math.hypot(x, y, z) || 1;
  out[at] = Math.round((x / l) * 127);
  out[at + 1] = Math.round((y / l) * 127);
  out[at + 2] = Math.round((z / l) * 127);
  out[at + 3] = 0;
}

/** A stored mesh rotated and moved by `placement`, written from vertex `v0` of `out`; without normals, the faces give them. */
function placeMesh(
  mesh: TStoredMesh,
  placement: TPlacement,
  out: { positions: Float32Array; normals: Int8Array },
  v0: number
): void {
  const n = mesh.positions.length / 3;
  const normals = mesh.normals ?? vertexNormals(mesh.positions, mesh.indices);
  const { rotation, at } = placement;
  for (let i = 0; i < n; i++) {
    const p = rotate(
      rotation,
      mesh.positions[i * 3],
      mesh.positions[i * 3 + 1],
      mesh.positions[i * 3 + 2]
    );
    out.positions[(v0 + i) * 3] = p[0] + at[0];
    out.positions[(v0 + i) * 3 + 1] = p[1] + at[1];
    out.positions[(v0 + i) * 3 + 2] = p[2] + at[2];
    const m = rotate(rotation, normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2]);
    writeNormal(out.normals, (v0 + i) * 4, m[0], m[1], m[2]);
  }
}

/** Normals, three floats a vertex, as four 8-bit normals a vertex. */
export function packNormals(normals: Float32Array): Int8Array {
  const n = normals.length / 3;
  const out = new Int8Array(n * 4);
  for (let i = 0; i < n; i++)
    writeNormal(out, i * 4, normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2]);
  return out;
}

const NO_TURN: TPlacement['rotation'] = [0, 0, 0, 1];

/** A mesh in the view's frame: the soma, stored in the file's frame, or a spine at full detail. */
export function surfaceOf(mesh: TStoredMesh, placement: TPlacement): TSurface {
  const n = mesh.positions.length / 3;
  const out = { positions: new Float32Array(n * 3), normals: new Int8Array(n * 4) };
  placeMesh(mesh, placement, out, 0);
  return { ...out, indices: n <= CHUNK_VERTICES ? Uint16Array.from(mesh.indices) : mesh.indices };
}

/** The spines' placements in the view's frame, from the spine table. */
export function placements({
  index,
  table,
  origin,
}: Pick<TPackLayout, 'index' | 'table' | 'origin'>): TPlacement[] {
  const [qx, qy, qz, qw, x, y, z] = ['qx', 'qy', 'qz', 'qw', 'x', 'y', 'z'].map((field) =>
    tableColumn(index, table, field)
  );
  return Array.from({ length: index.spines }, (_, s) => ({
    rotation: [qx(s), qy(s), qz(s), qw(s)],
    at: [x(s) - origin[0], y(s) - origin[1], z(s) - origin[2]],
  }));
}

/** Spines `first` to `end`, end excluded, merged into one mesh, each vertex with its spine's number. */
export function mergeSpines(
  meshes: TStoredMesh[],
  where: TPlacement[],
  first: number,
  end: number
): TSpineChunk {
  let vertices = 0;
  let indices = 0;
  for (let s = first; s < end; s++) {
    vertices += meshes[s].positions.length / 3;
    indices += meshes[s].indices.length;
  }
  const out = {
    positions: new Float32Array(vertices * 3),
    normals: new Int8Array(vertices * 4),
    indices: vertices <= CHUNK_VERTICES ? new Uint16Array(indices) : new Uint32Array(indices),
    spineIds: new Float32Array(vertices),
    starts: new Uint32Array(end - first + 1),
  };
  let v0 = 0;
  let i0 = 0;
  for (let s = first; s < end; s++) {
    const mesh = meshes[s];
    const n = mesh.positions.length / 3;
    out.starts[s - first] = i0;
    placeMesh(mesh, where[s], out, v0);
    out.spineIds.fill(s, v0, v0 + n);
    for (let k = 0; k < mesh.indices.length; k++) out.indices[i0 + k] = v0 + mesh.indices[k];
    v0 += n;
    i0 += mesh.indices.length;
  }
  out.starts[end - first] = i0;
  return { ...out, first, end, sphere: boundingSphere(out.positions) };
}

/** Where to cut the spines into chunks: as many in a row as fit `limit` vertices, a larger spine alone. */
export function chunkBounds(
  vertexCounts: ArrayLike<number>,
  limit = CHUNK_VERTICES
): [number, number][] {
  const out: [number, number][] = [];
  let first = 0;
  let held = 0;
  for (let s = 0; s < vertexCounts.length; s++) {
    if (s > first && held + vertexCounts[s] > limit) {
      out.push([first, s]);
      first = s;
      held = 0;
    }
    held += vertexCounts[s];
  }
  if (vertexCounts.length > first) out.push([first, vertexCounts.length]);
  return out;
}

export function boundingSphere(positions: ArrayLike<number>): [number, number, number, number] {
  if (positions.length === 0) return [0, 0, 0, 0];
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      lo[k] = Math.min(lo[k], positions[i + k]);
      hi[k] = Math.max(hi[k], positions[i + k]);
    }
  }
  const c = [0, 1, 2].map((k) => (lo[k] + hi[k]) / 2);
  let r = 0;
  for (let i = 0; i < positions.length; i += 3) {
    r = Math.max(
      r,
      Math.hypot(positions[i] - c[0], positions[i + 1] - c[1], positions[i + 2] - c[2])
    );
  }
  return [c[0], c[1], c[2], r];
}

/** Each spine's simplified mesh: its bytes cut by the offsets, read as their codecs say. */
function storedSpines(draco: DracoModule, part: PartReader, spines: number): TStoredMesh[] {
  const offsets = part.numbers('spine-offsets', Uint32Array);
  const codecs = part.bytesOf('spine-codecs');
  const blob = part.bytesOf('spines');
  return Array.from({ length: spines }, (_, s) =>
    decodeStored(draco, blob.subarray(offsets[s], offsets[s + 1]), codecs[s], true)
  );
}

/** The view part, whose bytes start at `start` in the file: the soma, and the spines merged in chunks. */
export function readView(
  draco: DracoModule,
  layout: TPackLayout,
  bytes: Uint8Array,
  start: number
): TSpinyView {
  const { index, base, origin } = layout;
  const part = new PartReader(index, base, bytes, start);
  const somaMesh = decodeStored(draco, part.bytesOf('soma'), index.soma.codec, false);
  const soma = surfaceOf(somaMesh, { rotation: NO_TURN, at: [-origin[0], -origin[1], -origin[2]] });
  const meshes = storedSpines(draco, part, index.spines);
  const where = placements(layout);
  const counts = meshes.map((m) => m.positions.length / 3);
  const chunks = chunkBounds(counts).map(([first, end]) => mergeSpines(meshes, where, first, end));
  return { soma, chunks };
}

/** Runs of spines close enough in the file to be fetched as one range: at most `gap` spines apart. */
export function spineRuns(spines: number[], gap = 4): number[][] {
  const runs: number[][] = [];
  for (const s of [...new Set(spines)].sort((a, b) => a - b)) {
    const run = runs.at(-1);
    if (run && s - run[run.length - 1] <= gap) run.push(s);
    else runs.push([s]);
  }
  return runs;
}
