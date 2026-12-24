import { swrCacheConfig } from '@/api/cache-storage';
import { AssetContentType } from '@/api/entitycore/types/shared/global';
import { entityCoreApi } from '@/api/entitycore/utils';
import { config } from '@/config';
import { fetchPointCloud } from '@/features/brain-atlas-viewer/api';
import { ensureBrainRegionAtlasData } from '@/features/brain-atlas-viewer/queries';
import { log } from '@/utils/logger';

import { RegionMeshNotAvailableError } from './errors';

import type { QueryClient } from '@tanstack/react-query';
import type { IAsset } from '@/api/entitycore/types/shared/global';
import type { IRegionMeasure } from '@/features/brain-atlas-viewer/types';

const isRegionMesh = ({ label, content_type }: IAsset) =>
  label === 'brain_atlas_region_mesh' && content_type === AssetContentType.gltf_binary;

const cacheMeshes = new Map<string, Promise<ArrayBuffer>>();

export async function getCachedBrainRegionMeshArrayBuffer({
  atlasId,
  regionId,
  queryClient,
}: {
  regionId: string;
  atlasId: string;
  queryClient: QueryClient;
}): Promise<ArrayBuffer> {
  const cacheKey = `${atlasId}:${regionId}`;
  const fromCache = cacheMeshes.get(cacheKey);
  if (fromCache) return fromCache;

  const promise = getBrainRegionMeshArrayBufferQuery({ atlasId, regionId, queryClient });
  cacheMeshes.set(cacheKey, promise);

  promise.catch(() => {
    cacheMeshes.delete(cacheKey);
  });

  return promise;
}

async function getBrainRegionMeshArrayBufferQuery({
  atlasId,
  regionId,
  queryClient,
}: {
  atlasId: string;
  regionId: string;
  queryClient: QueryClient;
}): Promise<ArrayBuffer> {
  log('info', '[GetBrainRegionMeshArrayBufferQuery]', {
    atlasId,
    regionId,
  });
  const { entity, asset } = await findRegionMesh({ atlasId, regionId, queryClient });

  const time = performance.now();
  const api = await entityCoreApi();
  const data = await api.get(
    `/brain-atlas-region/${entity.id}/assets/${asset.id}/download`,
    undefined,
    { cache: swrCacheConfig('brain-atlas-meshes') }
  );

  log('debug', 'GLTF', `${performance.now() - time} msec`, data);
  const mesh = data instanceof ArrayBuffer ? data : null;
  if (!mesh) {
    throw new Error(`Unable to download asset "${asset.id}" for entity "${entity.id}"!`);
  }
  return mesh;
}

async function findRegionMesh({
  atlasId,
  regionId,
  queryClient,
}: {
  atlasId: string;
  regionId: string;
  queryClient: QueryClient;
}) {
  const atlas = await getAtlas({ atlasId, queryClient });
  const entity = atlas.data.find((elem) => elem.brain_region_id === regionId);
  if (!entity) {
    throw new RegionMeshNotAvailableError(
      regionId,
      atlasId,
      `Unable to find region "${regionId}" in current Atlas ${atlasId}!`
    );
  }

  const asset = entity.assets.find(isRegionMesh);
  if (!asset) {
    throw new RegionMeshNotAvailableError(
      regionId,
      atlasId,
      `Unable to find entity "brain_atlas_region_mesh" of type "${AssetContentType.gltf_binary}" for entity "${entity.id}" (region "${regionId}")!`
    );
  }
  return { entity, asset };
}

export async function getRegionMeshId(options: {
  atlasId: string;
  regionId: string;
  queryClient: QueryClient;
}): Promise<string> {
  const { asset } = await findRegionMesh(options);
  return asset.id;
}

async function getAtlas({ atlasId, queryClient }: { atlasId: string; queryClient: QueryClient }) {
  return ensureBrainRegionAtlasData(queryClient, atlasId);
}

const cacheCells = new Map<number, Promise<ArrayBuffer>>();

export async function getCachedCellsArrayBuffer(
  annotationValue: number,
  accessToken: string
): Promise<ArrayBuffer> {
  const fromCache = cacheCells.get(annotationValue);
  if (fromCache) return fromCache;

  const promise = fetchPointCloud(
    { circuitId: config.LEGACY_DEFAULT_CIRCUIT_ID || '', annotationValue },
    accessToken
  );
  cacheCells.set(annotationValue, promise);

  promise.catch(() => {
    cacheCells.delete(annotationValue);
  });

  return promise;
}

export async function getRegionMeasures({
  atlasId,
  queryClient,
}: {
  atlasId: string;
  queryClient: QueryClient;
}): Promise<Map<string, IRegionMeasure>> {
  const atlas = await getAtlas({ atlasId, queryClient });
  return new Map(
    atlas.data.map(({ brain_region_id, assets, volume }) => [
      brain_region_id,
      { bytes: assets.find(isRegionMesh)?.size ?? 0, volume: volume ?? 0 },
    ])
  );
}
