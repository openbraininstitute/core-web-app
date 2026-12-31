import { getCellMorphology } from '@/api/entitycore/queries';
import { EntityTypeDict } from '@/api/entitycore/types';
import { ASSET_BASE_PATH } from '@/features/entity-download/constants';
import { Metadata } from '@/features/entity-download/metadata';
import {
  createTemplateFileEntry,
  getMetadataCsvEntryBase,
  tryAssetEntry,
} from '@/features/entity-download/utils';

import type { ReconstructionMorphologyJsonMetadata } from '@/features/entity-download/types';
import type { WorkspaceContext } from '@/types/common';

export async function* getCellMorphologyFiles(
  entityIds: string[],
  ctx?: WorkspaceContext,
  signal?: AbortSignal,
  failed: string[] = []
) {
  const metadata = new Metadata<ReconstructionMorphologyJsonMetadata>();

  try {
    yield await createTemplateFileEntry(EntityTypeDict.CellMorphology);
  } catch {}

  for (const entityId of entityIds) {
    if (signal?.aborted) return;

    let morphology: Awaited<ReturnType<typeof getCellMorphology>>;
    try {
      morphology = await getCellMorphology({ id: entityId, context: ctx });
    } catch {
      if (signal?.aborted) return;
      failed.push(`cell morphology ${entityId} (could not be read)`);
      continue;
    }

    const idx = metadata.entriesCount;

    const dataPath = `${ASSET_BASE_PATH}/${idx}`;
    const idxExtra = { idx, data_path: dataPath };

    metadata.add({
      csv: { ...idxExtra, ...getMetadataCsvEntryBase(morphology) },
      json: { ...idxExtra, ...morphology },
    });

    for await (const asset of morphology.assets) {
      const path = `${dataPath}/${asset.path}`;
      yield* tryAssetEntry({ entity: morphology, asset, path, ctx, signal }, failed);
    }
  }

  for await (const metadataFileEntry of metadata.getFileEntries()) {
    yield metadataFileEntry;
  }
}
