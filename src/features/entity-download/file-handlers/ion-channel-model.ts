import { getIonChannelModel } from '@/api/entitycore/queries/model/ion-channel-model';
import { EntityTypeDict } from '@/api/entitycore/types';
import { AssetLabel } from '@/api/entitycore/types/shared/global';
import { ASSET_BASE_PATH } from '@/features/entity-download/constants';
import { Metadata } from '@/features/entity-download/metadata';
import {
  createTemplateFileEntry,
  getMetadataCsvEntryBase,
  tryAssetEntry,
} from '@/features/entity-download/utils';

import type { WorkspaceContext } from '@/types/common';

export async function* getIonChannelModelFiles(
  entityIds: string[],
  ctx?: WorkspaceContext,
  signal?: AbortSignal,
  failed: string[] = []
) {
  const metadata = new Metadata<Record<string, unknown>>();

  try {
    yield await createTemplateFileEntry(EntityTypeDict.IonChannelModel);
  } catch {}

  for (const entityId of entityIds) {
    if (signal?.aborted) return;

    const icm = await getIonChannelModel({
      id: entityId,
      context: ctx,
    });

    const idx = metadata.entriesCount;

    const dataPath = `${ASSET_BASE_PATH}/${idx}`;
    const idxExtra = { idx, data_path: dataPath };

    metadata.add({
      csv: { ...idxExtra, ...getMetadataCsvEntryBase(icm) },
      json: { ...idxExtra, ...icm },
    });

    const configAsset = icm.assets.find((asset) => asset.label === AssetLabel.neuron_mechanisms);
    if (configAsset) {
      const path = `${dataPath}/${configAsset.path}`;
      yield* tryAssetEntry({ entity: icm, asset: configAsset, path, ctx, signal }, failed);
    }
  }

  for await (const metadataFileEntry of metadata.getFileEntries()) {
    yield metadataFileEntry;
  }
}
