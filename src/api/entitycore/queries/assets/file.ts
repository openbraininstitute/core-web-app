import { downloadAsset } from '@/api/entitycore/queries/assets';
import { compactRecord } from '@/utils/dictionary';

import type { TEntityTypeDict } from '@/api/entitycore/types/entity-type';
import type { WorkspaceContext } from '@/types/common';

/** One file of an entity, and the project it is read in. */
export type TAssetFile = {
  ctx?: WorkspaceContext;
  entityType: TEntityTypeDict;
  entityId: string;
  id: string;
};

/** Address in this app that leads to the file: a page can ask for it before its scripts run. */
export function assetFileUrl({ ctx, entityType, entityId, id }: TAssetFile) {
  const query = compactRecord({
    entityType,
    entityId,
    assetId: id,
    virtualLabId: ctx?.virtualLabId,
    projectId: ctx?.projectId,
  });
  return `/api/entity-download/file?${new URLSearchParams(query)}`;
}

function hasFile(response: Response | null): response is Response {
  return Boolean(response?.ok) && !response?.headers.get('content-type')?.includes('text/html');
}

/** Reads the file through `assetFileUrl`, or straight from entitycore when that fails. */
export async function downloadAssetFile(file: TAssetFile): Promise<ArrayBuffer> {
  const response = await fetch(assetFileUrl(file)).catch(() => null);
  return hasFile(response) ? response.arrayBuffer() : downloadAsset<ArrayBuffer>(file);
}
