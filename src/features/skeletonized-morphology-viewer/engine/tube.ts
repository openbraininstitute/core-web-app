import { buildMesh, gpuStatus } from '@/features/entities/cell-morphology/morpho-viewer/build-mesh';
import {
  buildParams,
  DEFAULT_BUILD,
} from '@/features/entities/cell-morphology/morpho-viewer/constants';
import {
  defaultPoolSize,
  MeshPool,
  workersFor,
} from '@/features/entities/cell-morphology/morpho-viewer/engine/pool';
import { SWC_SOMA } from '@/features/entities/cell-morphology/morpho-viewer/engine/swc';

import type { BuildSettings } from '@/features/entities/cell-morphology/morpho-viewer/constants';
import type { MeshResult } from '@/features/entities/cell-morphology/morpho-viewer/engine/mesher';
import type { TSpinyMorphology, TVec3 } from '../types';

/** The file's own path and radii, with only the points that change nothing dropped. */
const TUBE_BUILD: BuildSettings = {
  ...DEFAULT_BUILD,
  smoothing: 0,
  axonRadius: 'same',
  axonStep: 0,
  untangle: false,
};

/** The morphology as SWC text, around `origin`, which is what the mesher reads. */
export function toSwc(
  { points, structure }: Pick<TSpinyMorphology, 'points' | 'structure'>,
  origin: TVec3
): string {
  const rows = structure.length / 3;
  const n = points.length / 4;
  const end = (r: number) => (r + 1 < rows ? structure[(r + 1) * 3] : n);
  const last = new Int32Array(rows).fill(-1);
  const lines: string[] = [];
  let id = 0;
  for (let r = 0; r < rows; r++) {
    const first = structure[r * 3];
    const type = structure[r * 3 + 1];
    const up = structure[r * 3 + 2];
    let parent = up >= 0 ? last[up] : -1;
    for (let i = first; i < end(r); i++) {
      // A section's first point repeats its parent's last one: the mesher wants it once.
      if (i === first && up >= 0 && structure[up * 3 + 1] !== SWC_SOMA) {
        const j = end(up) - 1;
        if ([0, 1, 2].every((k) => points[i * 4 + k] === points[j * 4 + k])) continue;
      }
      id += 1;
      const [x, y, z] = [0, 1, 2].map((k) => points[i * 4 + k] - origin[k]);
      lines.push(`${id} ${type} ${x} ${y} ${z} ${points[i * 4 + 3] / 2} ${parent}`);
      parent = id;
    }
    last[r] = parent;
  }
  return lines.join('\n');
}

/** The tube mesh, by the morphology viewer's mesher, on the GPU where the session has one that works. */
export async function buildTube(
  morphology: Pick<TSpinyMorphology, 'points' | 'structure'>,
  origin: TVec3,
  signal: AbortSignal
): Promise<MeshResult> {
  const pool = new MeshPool(defaultPoolSize());
  const stop = () => pool.dispose();
  signal.addEventListener('abort', stop, { once: true });
  try {
    const { summary } = await pool.load(toSwc(morphology, origin));
    const neurites = summary.types.filter((t) => t.type !== SWC_SOMA);
    const cable = neurites.reduce((sum, t) => sum + t.cableLength, 0);
    const built = await buildMesh(
      pool,
      buildParams(
        TUBE_BUILD,
        neurites.map((t) => t.type)
      ),
      await gpuStatus(pool),
      true,
      { mesher: 'hybrid', workers: workersFor(cable, pool.size) }
    );
    if (!built) throw new DOMException('The tube build was superseded', 'AbortError');
    return built.result;
  } finally {
    signal.removeEventListener('abort', stop);
    pool.dispose();
  }
}
