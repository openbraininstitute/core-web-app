import { getCellMorphology, getEModel, getMEModel } from '@/api/entitycore/queries';
import { EntityTypeDict } from '@/api/entitycore/types';
import { ASSET_BASE_PATH } from '@/features/entity-download/constants';
import { Metadata } from '@/features/entity-download/metadata';
import {
  createTemplateFileEntry,
  getMetadataCsvEntryBase,
  tryAssetEntry,
} from '@/features/entity-download/utils';

import type { MemodelJsonMetadata } from '@/features/entity-download/types';
import type { WorkspaceContext } from '@/types/common';

export async function* getMEmodelFiles(
  entityIds: string[],
  ctx?: WorkspaceContext,
  signal?: AbortSignal,
  failed: string[] = []
) {
  const metadata = new Metadata<MemodelJsonMetadata>();

  try {
    yield await createTemplateFileEntry(EntityTypeDict.Memodel);
  } catch {}

  for (const entityId of entityIds) {
    if (signal?.aborted) return;

    const memodel = await getMEModel({
      id: entityId,
      context: ctx,
    });

    const idx = metadata.entriesCount;

    const dataPath = `${ASSET_BASE_PATH}/${idx}`;
    const idxExtra = { idx, data_path: dataPath };

    metadata.add({
      csv: { ...idxExtra, ...getMetadataCsvEntryBase(memodel) },
      json: { ...idxExtra, ...memodel },
    });

    const emodel = await getEModel({
      id: memodel.emodel.id,
      context: ctx,
    });

    // HOC file
    const hocFileAsset = emodel.assets.find((asset) => asset.label === 'neuron_hoc');
    if (hocFileAsset) {
      const path = `${dataPath}/${hocFileAsset.label}/${hocFileAsset.path}`;
      yield* tryAssetEntry({ entity: emodel, asset: hocFileAsset, path, ctx, signal }, failed);
    }

    // Morphologies
    const morphology = await getCellMorphology({
      id: memodel.morphology.id,
      context: ctx,
    });

    const morphAssets = morphology.assets.filter((asset) => asset.label === 'morphology');

    for await (const asset of morphAssets) {
      const path = `${dataPath}/${asset.label}/${asset.path}`;
      yield* tryAssetEntry({ entity: morphology, asset, path, ctx, signal }, failed);
    }

    // MOD files
    for await (const icEntity of emodel.ion_channel_models) {
      const asset = icEntity.assets.find((a) => a.label === 'neuron_mechanisms');
      if (asset) {
        const path = `${dataPath}/${asset.label}/${asset.path}`;
        yield* tryAssetEntry({ entity: icEntity, asset, path, ctx, signal }, failed);
      }
    }
  }

  for await (const metadataFileEntry of metadata.getFileEntries()) {
    yield metadataFileEntry;
  }
}
