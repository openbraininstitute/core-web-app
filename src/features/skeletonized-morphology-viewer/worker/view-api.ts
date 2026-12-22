/**
 * What the view worker exposes over Comlink: the pack's view part read into the soma and the spines in chunks, the
 * spines at full detail fetched by range as the view zooms in, and the section of each vertex of the tube mesh. It
 * keeps the full spines' offsets from the view part, and lives as long as the 3D view.
 */
import * as Comlink from 'comlink';

import { PartReader } from '../pack/format';
import { fetchRange, readPart } from '../pack/read-part';
import { decodeStored, placements, readView, spineRuns, surfaceOf } from '../pack/view';
import { assignSections } from '../statistics/tube-sections';

import type { DracoModule } from '@/features/entities/em-cell-mesh/viewer/engine/decode';
import type { CacheBounds } from '@/utils/asset-cache';
import type {
  TFullIndex,
  TFullSpine,
  TPackLayout,
  TPackRequest,
  TSpinyView,
  TSurface,
} from '../types';

const buffersOf = (s: TSurface) => [s.positions.buffer, s.normals.buffer, s.indices.buffer];

export function createViewApi(cache: CacheBounds | null, loadDraco: () => Promise<DracoModule>) {
  let draco: Promise<DracoModule> | null = null;
  const module = () => {
    draco ??= loadDraco();
    return draco;
  };
  let full: TFullIndex | null = null;

  return {
    async open(request: TPackRequest, layout: TPackLayout): Promise<TSpinyView> {
      const d = await module();
      const [start] = request.parts.view;
      const view = await readPart(request, 'view', cache, (bytes) => {
        const read = readView(d, layout, bytes, start);
        const part = new PartReader(layout.index, layout.base, bytes, start);
        const entry = layout.index.sections.find((s) => s.name === 'full');
        full = entry
          ? {
              offsets: part.numbers('full-offsets', Uint32Array),
              codecs: part.bytesOf('full-codecs').slice(),
              start: layout.base + entry.offset,
              where: placements(layout),
            }
          : null;
        return read;
      });
      const buffers = [...buffersOf(view.soma)];
      for (const c of view.chunks)
        buffers.push(...buffersOf(c), c.spineIds.buffer, c.starts.buffer);
      return Comlink.transfer(view, buffers);
    },

    /** The spines at full detail, fetched in runs of spines near one another in the file. */
    async full(request: TPackRequest, spines: number[]): Promise<TFullSpine[]> {
      const index = full;
      if (!index) throw new Error('the view part is not read yet');
      const d = await module();
      const { offsets, codecs, start, where } = index;
      const runs = await Promise.all(
        spineRuns(spines).map(async (run) => {
          const from = offsets[run[0]];
          const bytes = await fetchRange(
            request,
            start + from,
            start + offsets[run[run.length - 1] + 1]
          );
          return run.map((spine) => {
            const blob = bytes.subarray(offsets[spine] - from, offsets[spine + 1] - from);
            return {
              spine,
              surface: surfaceOf(decodeStored(d, blob, codecs[spine], false), where[spine]),
            };
          });
        })
      );
      const out = runs.flat();
      return Comlink.transfer(
        out,
        out.flatMap((f) => buffersOf(f.surface))
      );
    },

    sections(
      positions: Float32Array,
      vertexTypes: Uint8Array,
      shift: [number, number, number],
      points: Float32Array,
      structure: Int32Array
    ): Int32Array {
      const rows = assignSections(positions, vertexTypes, shift, points, structure);
      return Comlink.transfer(rows, [rows.buffer]);
    },
  };
}
