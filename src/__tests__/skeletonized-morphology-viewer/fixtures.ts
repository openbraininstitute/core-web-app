import { MorphologyPackState } from '@/api/small-scale-simulator/circuit/morphology-pack';
import { analyse } from '@/features/skeletonized-morphology-viewer/statistics/arbors';

import type { TSpinyMorphologyPackStatus } from '@/api/small-scale-simulator/cell-morphology/spiny-morphology-pack';
import type { TPackIndex, TSpinyMorphology } from '@/features/skeletonized-morphology-viewer/types';

export const FIELDS = ['x', 'y', 'z', 'section', 'type', 'length'];
export const TYPE_NAMES = ['mushroom', 'thin'];

/**
 * A neuron of a soma at the origin and two arbors along +x and +y: a basal dendrite of one section of 30 µm, and an
 * apical one of 10 µm that branches into two of 5 µm. Diameters are 2 µm throughout.
 */
export function neuron() {
  // x, y, z, diameter
  const points = new Float32Array([
    // row 0, soma
    0, 0, 0, 4,
    // row 1, basal: along +x
    0, 0, 0, 2, 10, 0, 0, 2, 30, 0, 0, 2,
    // row 2, apical trunk: along +y
    0, 0, 0, 2, 0, 10, 0, 2,
    // row 3, apical branch along +z
    0, 10, 0, 2, 0, 10, 5, 2,
    // row 4, apical branch along -z
    0, 10, 0, 2, 0, 10, -5, 2,
  ]);
  // first point, type, parent
  const structure = new Int32Array([0, 1, -1, 1, 3, 0, 4, 4, 0, 6, 4, 2, 8, 4, 2]);
  return { points, structure };
}

/** Three spines: two on the basal section, one on an apical branch; one of type `thin`. */
export function spineTable(): Float32Array {
  return new Float32Array([10, 0, 1, 1, 0, 1.1, 30, 0, 1, 1, 1, 0.9, 0, 10, 4, 3, 0, 1.4]);
}

/** The neuron with its spines, as it is once loaded and analysed. */
export function morphology(): TSpinyMorphology {
  const { points, structure } = neuron();
  const analysis = analyse(points, structure, {
    positions: new Float32Array([10, 0, 1, 30, 0, 1, 0, 10, 4]),
    sections: new Int32Array([1, 1, 3]),
    types: new Uint8Array([0, 1, 0]),
    typeCount: 2,
  });
  const index = { spines: 3, fields: FIELDS, typeNames: TYPE_NAMES } as TPackIndex;
  return { index, base: 0, table: spineTable(), points, structure, analysis };
}

const align = (n: number) => (n + 3) & ~3;

/** A version-1 pack of the morphology part alone, as Bluenaas lays it out. */
export function packBytes(
  sections: Record<string, ArrayBufferView>,
  { version = 1, magic = 'SMPK' }: { version?: number; magic?: string } = {}
): { bytes: Uint8Array; index: TPackIndex } {
  const entries: TPackIndex['sections'] = [];
  let offset = 0;
  for (const [name, data] of Object.entries(sections)) {
    entries.push({ name, offset, length: data.byteLength });
    offset = align(offset + data.byteLength);
  }
  const index: TPackIndex = {
    neuron: 'n1',
    spines: 3,
    fields: FIELDS,
    typeNames: TYPE_NAMES,
    morphology: { points: 10, sections: 5 },
    soma: { triangles: 0, codec: 0 },
    sections: entries,
    parts: { morphology: [0, 0], view: [0, 0], full: [0, 0] },
  };
  // The parts are only known once the index's length is: pad it so that writing them does not change it.
  let json = JSON.stringify(index);
  const reserved = json.length + 64;
  const base = 12 + align(reserved);
  index.parts = {
    morphology: [0, base + offset],
    view: [base + offset, base + offset],
    full: [base + offset, base + offset],
  };
  json = JSON.stringify(index).padEnd(align(reserved), ' ');
  const bytes = new Uint8Array(base + offset);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < 4; i++) bytes[i] = magic.charCodeAt(i);
  view.setUint16(4, version, true);
  view.setUint32(8, json.length, true);
  bytes.set(new TextEncoder().encode(json), 12);
  for (const entry of entries) {
    const data = sections[entry.name];
    bytes.set(new Uint8Array(data.buffer, data.byteOffset, data.byteLength), base + entry.offset);
  }
  return { bytes, index };
}

export const READY: TSpinyMorphologyPackStatus = {
  state: MorphologyPackState.Ready,
  size: 1234,
  sha256: 'ab12',
  parts: {} as Extract<TSpinyMorphologyPackStatus, { state: 'ready' }>['parts'],
};
