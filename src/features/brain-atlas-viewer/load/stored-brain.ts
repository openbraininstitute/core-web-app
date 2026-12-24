import { transfer } from 'comlink';

import { toRegionNode } from '@/features/brain-atlas-viewer/helpers';
import { keepSurface } from '@/features/brain-atlas-viewer/load/source';
import { surfaceKey } from '@/features/brain-atlas-viewer/load/surface-cache';
import { inBrainWorker } from '@/features/brain-atlas-viewer/load/worker-pool';

import type { IBrainRegionHierarchy } from '@/api/entitycore/types/entities/brain-region';
import type { IBrainSource } from '@/features/brain-atlas-viewer/load/show-brain';
import type {
  IRegionNode,
  IStoredBrain,
  IStoredBrainFile,
} from '@/features/brain-atlas-viewer/types';

/** Reads a stored brain: the length of its JSON header, the header, then its meshes. */
export function unpackBrain(bytes: ArrayBuffer): IStoredBrainFile {
  const headerSize = new DataView(bytes).getUint32(0, true);
  const { shell, regions } = JSON.parse(
    new TextDecoder().decode(new Uint8Array(bytes, 4, headerSize))
  );
  return { shell, regions, meshes: bytes.slice(4 + headerSize) };
}

export async function fetchStoredBrain(file: string): Promise<IStoredBrainFile> {
  const response = await fetch(file);
  if (!response.ok) throw new Error(`Unable to load the stored brain: ${response.status}`);
  return unpackBrain(await response.arrayBuffer());
}

/** The species' root region with the parts of its stored brain in it. */
export function toStoredTree(
  root: IBrainRegionHierarchy,
  { regions }: IStoredBrainFile
): IRegionNode {
  return {
    ...toRegionNode(root),
    children: regions.map(({ id, name, acronym, color }, index) => ({
      id,
      name,
      acronym,
      color,
      annotation: index + 1,
      children: [],
    })),
  };
}

export const measuresOf = ({ regions }: IStoredBrainFile) =>
  new Map(regions.map(({ id, size, volume }) => [id, { bytes: size, volume }]));

export function createStoredSource(
  { file, presentation }: IStoredBrain,
  brain: IStoredBrainFile,
  rootId: string
): IBrainSource {
  const measures = measuresOf(brain);
  const ready = new Set<string>();
  return {
    isReady: (regionId) => ready.has(regionId),
    measures: async () => measures,
    async surface(regionId, placement) {
      const mesh =
        regionId === rootId ? brain.shell : brain.regions.find(({ id }) => id === regionId);
      if (!mesh) throw new Error(`The stored brain has no region "${regionId}"`);
      const key = surfaceKey(`${file}#${mesh.start}+${mesh.size}`, placement);
      const surface = await keepSurface(key, () =>
        inBrainWorker((api) => {
          const bytes = brain.meshes.slice(mesh.start, mesh.start + mesh.size);
          return api.surface(transfer(bytes, [bytes]), presentation, placement, key);
        })
      );
      ready.add(regionId);
      return surface;
    },
    cells: async () => null,
  };
}
