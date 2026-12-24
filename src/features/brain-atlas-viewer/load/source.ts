import { transfer } from 'comlink';

import { config } from '@/config';
import {
  getCachedBrainRegionMeshArrayBuffer,
  getCachedCellsArrayBuffer,
  getRegionMeasures,
  getRegionMeshId,
} from '@/features/brain-atlas-viewer/brain-atlas-viewer-gltf/services/services';
import { surfaceKey } from '@/features/brain-atlas-viewer/load/surface-cache';
import { inBrainWorker } from '@/features/brain-atlas-viewer/load/worker-pool';

import type { QueryClient } from '@tanstack/react-query';
import type { IBrainSource } from '@/features/brain-atlas-viewer/load/show-brain';
import type {
  IAtlasPresentation,
  ICellVolume,
  IPlacedSurface,
} from '@/features/brain-atlas-viewer/types';

const SURFACES_KEPT = 128;
const VOLUMES_KEPT = 3;

const surfaces = new Map<string, Promise<IPlacedSurface>>();
const ready = new Set<string>();
const volumes = new Map<ArrayBuffer, Promise<ICellVolume | null>>();

function kept<K, V>(cache: Map<K, Promise<V>>, most: number, key: K, make: () => Promise<V>) {
  const found = cache.get(key);
  const value = found ?? make();
  cache.delete(key);
  cache.set(key, value);
  if (!found) {
    value.catch(() => {
      if (cache.get(key) === value) cache.delete(key);
    });
  }
  const [oldest] = cache.keys();
  if (cache.size > most && oldest !== undefined) cache.delete(oldest);
  return value;
}

export const keepSurface = (key: string, make: () => Promise<IPlacedSurface>) =>
  kept(surfaces, SURFACES_KEPT, key, async () => {
    const made = await inBrainWorker((api) => api.kept(key));
    return made ?? make();
  });

export function createBrainSource({
  atlasId,
  presentation,
  accessToken,
  queryClient,
  withCells,
}: {
  atlasId: string;
  presentation: IAtlasPresentation;
  accessToken: string;
  queryClient: QueryClient;
  withCells: boolean;
}): IBrainSource {
  return {
    isReady: (regionId) => ready.has(`${atlasId}:${regionId}`),
    measures: () => getRegionMeasures({ atlasId, queryClient }),
    async surface(regionId, placement) {
      const region = { atlasId, regionId, queryClient };
      const key = surfaceKey(await getRegionMeshId(region), placement);
      const surface = await keepSurface(key, async () => {
        const data = await getCachedBrainRegionMeshArrayBuffer(region);
        return inBrainWorker((api) => {
          const bytes = data.slice(0);
          return api.surface(transfer(bytes, [bytes]), presentation, placement, key);
        });
      });
      ready.add(`${atlasId}:${regionId}`);
      return surface;
    },
    async cells(region, colors, placement) {
      if (!withCells || atlasId !== config.MOUSE_ATLAS__ID) return null;
      const data = await getCachedCellsArrayBuffer(region.annotation, accessToken);
      return kept(volumes, VOLUMES_KEPT, data, () =>
        inBrainWorker((api) => {
          const bytes = data.slice(0);
          return api.cells(transfer(bytes, [bytes]), colors, placement);
        })
      );
    },
  };
}
