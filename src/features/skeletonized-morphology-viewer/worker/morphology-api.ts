/**
 * What the morphology worker exposes over Comlink: the pack's morphology part, from the cache or Bluenaas, read and
 * measured (`analyse`), so that the arbor grid and the statistics need nothing else.
 */
import * as Comlink from 'comlink';

import { PartReader, readIndex, tableColumn } from '../pack/format';
import { readPart } from '../pack/read-part';
import { analyse } from '../statistics/arbors';

import type { CacheBounds } from '@/utils/asset-cache';
import type { TPackIndex, TPackRequest, TSpinyMorphology } from '../types';

function spineInput(index: TPackIndex, table: Float32Array) {
  const n = index.spines;
  const positions = new Float32Array(n * 3);
  const sections = new Int32Array(n);
  const types = new Uint8Array(n);
  const [x, y, z, section, type] = ['x', 'y', 'z', 'section', 'type'].map((field) =>
    tableColumn(index, table, field)
  );
  for (let s = 0; s < n; s++) {
    positions[s * 3] = x(s);
    positions[s * 3 + 1] = y(s);
    positions[s * 3 + 2] = z(s);
    sections[s] = section(s);
    types[s] = type(s);
  }
  return { positions, sections, types, typeCount: index.typeNames.length };
}

/** The morphology part, which starts at the file's first byte, read and measured. */
export function readMorphology(bytes: Uint8Array): TSpinyMorphology {
  const { index, base } = readIndex(bytes);
  const part = new PartReader(index, base, bytes, 0);
  const table = part.numbers('table', Float32Array);
  const points = part.numbers('points', Float32Array);
  const structure = part.numbers('structure', Int32Array);
  const analysis = analyse(points, structure, spineInput(index, table));
  return { index, base, table, points, structure, analysis };
}

export function createMorphologyApi(cache: CacheBounds | null) {
  return {
    async open(request: TPackRequest): Promise<TSpinyMorphology> {
      const morphology = await readPart(request, 'morphology', cache, readMorphology);
      const { table, points, structure } = morphology;
      return Comlink.transfer(morphology, [table.buffer, points.buffer, structure.buffer]);
    },
  };
}

export type TMorphologyApi = ReturnType<typeof createMorphologyApi>;
