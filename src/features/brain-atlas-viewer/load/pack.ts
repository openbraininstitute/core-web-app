import * as z from 'zod/mini';

import { vectorOf } from '@/features/brain-atlas-viewer/helpers';
import { boundsOf } from '@/features/brain-atlas-viewer/load/surface';

import type { MeshoptDecoder } from 'meshoptimizer/decoder';
import type { MeshoptEncoder } from 'meshoptimizer/encoder';
import type {
  IBrainPack,
  IBrainSurface,
  ICellVolume,
  IPackedMesh,
  IPackHeader,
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

const vector = z.tuple([z.number(), z.number(), z.number()]);
const packedMesh = z.object({
  vertices: z.number(),
  indices: z.number(),
  fine: z.number(),
  min: vector,
  step: vector,
  sizes: z.tuple([z.number(), z.number(), z.number(), z.number()]),
});
const packHeader: z.ZodMiniType<IPackHeader> = z.object({
  placement: z.object({
    axes: z.tuple([vector, vector, vector]),
    centre: vector,
    scale: z.number(),
  }),
  shell: packedMesh,
  parts: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      acronym: z.string(),
      color: z.string(),
      volume: z.number(),
      mesh: packedMesh,
    })
  ),
});
const cellsHeader: z.ZodMiniType<Omit<ICellVolume, 'data'>> = z.object({
  size: vector,
  min: vector,
  max: vector,
  count: z.number(),
});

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

function split<H>(bytes: ArrayBuffer, about: z.ZodMiniType<H>): { header: H; body: Uint8Array } {
  const view = new DataView(bytes);
  if (view.getUint32(0, true) !== MAGIC) throw new Error('This is not a brain file');
  const size = view.getUint32(4, true);
  const text = new TextDecoder().decode(new Uint8Array(bytes, PREFIX_BYTES, size));
  return {
    header: about.parse(JSON.parse(text)),
    body: new Uint8Array(bytes, PREFIX_BYTES + size),
  };
}

export function packBrain(
  { shell, parts, ...about }: IBrainPack,
  encoder: TEncoder
): Uint8Array<ArrayBuffer> {
  const chunks: Uint8Array[] = [];
  const add = ({ positions, normals, indices, fine }: IBrainSurface): IPackedMesh => {
    const vertices = positions.length / 3;
    const { min, max } = boundsOf(positions);
    const step = vectorOf((axis) => (max[axis] - min[axis]) / STEPS || 1);
    const places = new Uint16Array(4 * vertices);
    positions.forEach((value, i) => {
      const axis = i % 3;
      places[4 * Math.floor(i / 3) + axis] = Math.round((value - min[axis]) / step[axis]);
    });
    const facings = Int8Array.from(normals, (value) => Math.round((value / INT16) * INT8));
    const store = (chunk: Uint8Array) => {
      chunks.push(chunk);
      return chunk.length;
    };
    const storeLevel = (level: IBrainSurface['indices']) =>
      store(encoder.encodeIndexBuffer(bytesOf(Uint32Array.from(level)), level.length, INDEX_BYTES));
    return {
      vertices,
      indices: indices.length,
      fine,
      min,
      step,
      sizes: [
        store(encoder.encodeVertexBuffer(bytesOf(places), vertices, POSITION_BYTES)),
        store(encoder.encodeVertexBuffer(bytesOf(facings), vertices, NORMAL_BYTES)),
        storeLevel(indices.slice(0, fine)),
        storeLevel(indices.slice(fine)),
      ],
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
  const { header, body } = split(bytes, packHeader);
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
  const { header, body } = split(bytes, cellsHeader);
  return { ...header, data: body.slice() };
}
