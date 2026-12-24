import type { MeshoptDecoder } from 'meshoptimizer/decoder';
import type { MeshoptEncoder } from 'meshoptimizer/encoder';
import type {
  IBrainPack,
  IBrainSurface,
  ICellVolume,
  IPackedMesh,
  IPackHeader,
  TVec3,
} from '@/features/brain-atlas-viewer/types';

const MAGIC = 0x314e5242;
const PREFIX_BYTES = 8;
const STEPS = 4095;
const INT8 = 127;
const INT16 = 32767;
const POSITION_BYTES = 8;
const NORMAL_BYTES = 4;
const INDEX_BYTES = 4;
const MOST_SHORT = 65_535;

type TEncoder = Pick<typeof MeshoptEncoder, 'encodeVertexBuffer' | 'encodeIndexBuffer'>;
type TDecoder = Pick<typeof MeshoptDecoder, 'decodeVertexBuffer' | 'decodeIndexBuffer'>;

const bytesOf = (array: ArrayBufferView) =>
  new Uint8Array(array.buffer, array.byteOffset, array.byteLength);

function join(header: object, chunks: Uint8Array[]): Uint8Array<ArrayBuffer> {
  const text = new TextEncoder().encode(JSON.stringify(header));
  const total = chunks.reduce((sum, { length }) => sum + length, PREFIX_BYTES + text.length);
  const file = new Uint8Array(total);
  const view = new DataView(file.buffer);
  view.setUint32(0, MAGIC, true);
  view.setUint32(4, text.length, true);
  file.set(text, PREFIX_BYTES);
  let at = PREFIX_BYTES + text.length;
  for (const chunk of chunks) {
    file.set(chunk, at);
    at += chunk.length;
  }
  return file;
}

function split<H>(bytes: ArrayBuffer): { header: H; body: Uint8Array } {
  const view = new DataView(bytes);
  if (view.getUint32(0, true) !== MAGIC) throw new Error('This is not a brain file');
  const size = view.getUint32(4, true);
  const text = new TextDecoder().decode(new Uint8Array(bytes, PREFIX_BYTES, size));
  return { header: JSON.parse(text), body: new Uint8Array(bytes, PREFIX_BYTES + size) };
}

export function packBrain(
  { shell, parts, ...about }: IBrainPack,
  encoder: TEncoder
): Uint8Array<ArrayBuffer> {
  const chunks: Uint8Array[] = [];
  const add = ({ positions, normals, indices, fine }: IBrainSurface): IPackedMesh => {
    const vertices = positions.length / 3;
    const min: TVec3 = [Infinity, Infinity, Infinity];
    const max: TVec3 = [-Infinity, -Infinity, -Infinity];
    positions.forEach((value, i) => {
      min[i % 3] = Math.min(min[i % 3], value);
      max[i % 3] = Math.max(max[i % 3], value);
    });
    const step = min.map((low, axis) => (max[axis] - low) / STEPS || 1) as TVec3;
    const places = new Uint16Array(4 * vertices);
    positions.forEach((value, i) => {
      const axis = i % 3;
      places[4 * Math.floor(i / 3) + axis] = Math.round((value - min[axis]) / step[axis]);
    });
    const facings = Int8Array.from(normals, (value) => Math.round((value / INT16) * INT8));
    const encoded = [
      encoder.encodeVertexBuffer(bytesOf(places), vertices, POSITION_BYTES),
      encoder.encodeVertexBuffer(bytesOf(facings), vertices, NORMAL_BYTES),
      ...[indices.slice(0, fine), indices.slice(fine)].map((level) =>
        encoder.encodeIndexBuffer(bytesOf(Uint32Array.from(level)), level.length, INDEX_BYTES)
      ),
    ];
    chunks.push(...encoded);
    return {
      vertices,
      indices: indices.length,
      fine,
      min,
      step,
      sizes: encoded.map(({ length }) => length),
    };
  };
  const header: IPackHeader = {
    ...about,
    shell: add(shell),
    parts: parts.map(({ surface, ...part }) => ({ ...part, mesh: add(surface) })),
  };
  return join(header, chunks);
}

export function unpackBrain(bytes: ArrayBuffer, decoder: TDecoder): IBrainPack {
  const { header, body } = split<IPackHeader>(bytes);
  let at = 0;
  const next = (size: number) => {
    at += size;
    return body.subarray(at - size, at);
  };
  const read = ({ vertices, indices, fine, min, step, sizes }: IPackedMesh): IBrainSurface => {
    const places = new Uint16Array(4 * vertices);
    decoder.decodeVertexBuffer(bytesOf(places), vertices, POSITION_BYTES, next(sizes[0]));
    const facings = new Int8Array(4 * vertices);
    decoder.decodeVertexBuffer(bytesOf(facings), vertices, NORMAL_BYTES, next(sizes[1]));
    const both = new Uint32Array(indices);
    for (const [level, size] of [
      [both.subarray(0, fine), sizes[2]],
      [both.subarray(fine), sizes[3]],
    ] as const) {
      const encoded = next(size);
      if (level.length > 0) {
        decoder.decodeIndexBuffer(bytesOf(level), level.length, INDEX_BYTES, encoded);
      }
    }
    const positions = new Float32Array(3 * vertices);
    const normals = new Int16Array(4 * vertices);
    for (let vertex = 0; vertex < vertices; vertex += 1) {
      for (let axis = 0; axis < 3; axis += 1) {
        positions[3 * vertex + axis] = min[axis] + step[axis] * places[4 * vertex + axis];
      }
      for (let axis = 0; axis < 4; axis += 1) {
        normals[4 * vertex + axis] = Math.round((facings[4 * vertex + axis] / INT8) * INT16);
      }
    }
    return {
      positions,
      normals,
      indices: vertices > MOST_SHORT ? both : Uint16Array.from(both),
      fine,
    };
  };
  const { shell, parts, ...about } = header;
  return {
    ...about,
    shell: read(shell),
    parts: parts.map(({ mesh, ...part }) => ({ ...part, surface: read(mesh) })),
  };
}

export function packCells({ data, ...about }: ICellVolume): Uint8Array<ArrayBuffer> {
  return join(about, [data]);
}

export function unpackCells(bytes: ArrayBuffer): ICellVolume {
  const { header, body } = split<Omit<ICellVolume, 'data'>>(bytes);
  return { ...header, data: body.slice() };
}
