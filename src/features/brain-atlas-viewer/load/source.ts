import { transfer } from 'comlink';

import { config } from '@/config';
import {
  getBrainRegionMeshArrayBuffer,
  getCellsArrayBuffer,
  getRegionMeasures,
  getRegionMeshId,
} from '@/features/brain-atlas-viewer/brain-atlas-viewer-gltf/services/services';
import { fetchPackedCells, measuresOf } from '@/features/brain-atlas-viewer/load/pack-file';
import { surfaceKey } from '@/features/brain-atlas-viewer/load/surface-cache';
import { inBrainWorker } from '@/features/brain-atlas-viewer/load/worker-pool';

import type { QueryClient } from '@tanstack/react-query';
import type { IBrainSource } from '@/features/brain-atlas-viewer/load/show-brain';
import type {
  IAtlasPresentation,
  IBrainPack,
  ICellVolume,
  IPlacedSurface,
} from '@/features/brain-atlas-viewer/types';

const SURFACES_KEPT = 128;
const VOLUMES_KEPT = 3;
const POINT_CLOUDS_KEPT = 12;

const surfaces = new Map<string, Promise<IPlacedSurface>>();
const ready = new Set<string>();
const pointClouds = new Map<number, Promise<ArrayBuffer>>();
const volumes = new Map<string, Promise<ICellVolume | null>>();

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

const keepSurface = (key: string, make: () => Promise<IPlacedSurface>) =>
  kept(surfaces, SURFACES_KEPT, key, async () => {
    const made = await inBrainWorker((api) => api.kept(key));
    return made ?? make();
  });

export function createBrainSource({
  id,
  rootId,
  atlasId,
  pack,
  cellFiles,
  presentation,
  getAccessToken,
  queryClient,
  withCells,
}: {
  id: string;
  rootId: string;
  atlasId?: string;
  pack: IBrainPack | null;
  cellFiles?: Readonly<Record<string, string>>;
  presentation: IAtlasPresentation;
  getAccessToken: () => string;
  queryClient: QueryClient;
  withCells: boolean;
}): IBrainSource {
  const packed = new Map(pack?.parts.map(({ surface, ...part }) => [part.id, surface]));
  return {
    whole: pack?.parts.map(({ id, name, color }) => ({ id, name, color })) ?? null,
    isReady: (regionId) => ready.has(`${id}:${regionId}`),
    async measures() {
      if (atlasId) return getRegionMeasures({ atlasId, queryClient });
      return pack ? measuresOf(pack) : new Map();
    },
    async surface(regionId, placement) {
      const own = regionId === rootId ? pack?.shell : packed.get(regionId);
      if (pack && own) {
        ready.add(`${id}:${regionId}`);
        return { surface: own, placement: pack.placement };
      }
      if (!atlasId) throw new Error(`The stored brain has no region "${regionId}"`);
      const region = { atlasId, regionId, queryClient };
      const key = surfaceKey(await getRegionMeshId(region), placement);
      const surface = await keepSurface(key, async () => {
        const data = await getBrainRegionMeshArrayBuffer(region);
        return inBrainWorker((api) => {
          const bytes = data.slice(0);
          return api.surface(transfer(bytes, [bytes]), presentation, placement, key);
        });
      });
      ready.add(`${id}:${regionId}`);
      return surface;
    },
    async cells(region, colors, placement) {
      if (!withCells || atlasId !== config.MOUSE_ATLAS__ID) return null;
      const cellsFile = cellFiles?.[region.id];
      if (cellsFile) {
        const stored = await kept(volumes, VOLUMES_KEPT, cellsFile, () =>
          fetchPackedCells(cellsFile)
        ).catch(() => null);
        if (stored) return stored;
      }
      return kept(volumes, VOLUMES_KEPT, `region-${region.annotation}`, async () => {
        const data = await kept(pointClouds, POINT_CLOUDS_KEPT, region.annotation, () =>
          getCellsArrayBuffer(region.annotation, getAccessToken())
        );
        return inBrainWorker((api) => {
          const bytes = data.slice(0);
          return api.cells(transfer(bytes, [bytes]), colors, placement);
        });
      });
    },
  };
}
