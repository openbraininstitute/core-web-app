import { transfer } from 'comlink';

import { toRegionNode } from '@/features/brain-atlas-viewer/helpers';
import { inBrainWorker } from '@/features/brain-atlas-viewer/load/worker-pool';

import type { IBrainRegionHierarchy } from '@/api/entitycore/types/entities/brain-region';
import type { IBrainPack, ICellVolume, IRegionNode } from '@/features/brain-atlas-viewer/types';

async function fetchFile(file: string): Promise<ArrayBuffer> {
  const response = await fetch(file);
  if (!response.ok) throw new Error(`Unable to load ${file}: ${response.status}`);
  return response.arrayBuffer();
}

export async function fetchBrainPack(file: string): Promise<IBrainPack> {
  const bytes = await fetchFile(file);
  return inBrainWorker((api) => api.brain(transfer(bytes, [bytes])));
}

export async function fetchPackedCells(file: string): Promise<ICellVolume> {
  const bytes = await fetchFile(file);
  return inBrainWorker((api) => api.packedCells(transfer(bytes, [bytes])));
}

export function toStoredTree(root: IBrainRegionHierarchy, { parts }: IBrainPack): IRegionNode {
  return {
    ...toRegionNode(root),
    children: parts.map(({ id, name, acronym, color }, index) => ({
      id,
      name,
      acronym,
      color,
      annotation: index + 1,
      children: [],
    })),
  };
}

export const measuresOf = ({ parts }: IBrainPack) =>
  new Map(
    parts.map(({ id, surface, volume }) => [id, { bytes: surface.positions.byteLength, volume }])
  );
