import { getSingleNeuronSynaptomeSimulation } from '@/api/entitycore/queries';
import { EntityTypeDict } from '@/api/entitycore/types';
import { ASSET_BASE_PATH } from '@/features/entity-download/constants';
import { Metadata } from '@/features/entity-download/metadata';
import {
  createTemplateFileEntry,
  getMetadataCsvEntryBase,
  tryAssetEntry,
} from '@/features/entity-download/utils';

import type { WorkspaceContext } from '@/types/common';

export async function* getSingleNeuronSynaptomeSimulationFiles(
  entityIds: string[],
  ctx?: WorkspaceContext,
  signal?: AbortSignal,
  failed: string[] = []
) {
  const metadata = new Metadata<Record<string, unknown>>();

  try {
    yield await createTemplateFileEntry(EntityTypeDict.SingleNeuronSimulation);
  } catch {}

  for (const entityId of entityIds) {
    if (signal?.aborted) return;

    const singleNeuronSimulation = await getSingleNeuronSynaptomeSimulation({
      id: entityId,
      context: ctx,
    });

    const idx = metadata.entriesCount;

    const dataPath = `${ASSET_BASE_PATH}/${idx}`;
    const idxExtra = { idx, data_path: dataPath };

    metadata.add({
      csv: { ...idxExtra, ...getMetadataCsvEntryBase(singleNeuronSimulation) },
      json: { ...idxExtra, ...singleNeuronSimulation },
    });

    const configAsset = singleNeuronSimulation.assets.find(
      (asset) => asset.label === 'single_neuron_synaptome_simulation_data'
    );
    if (configAsset) {
      const path = `${dataPath}/${configAsset.path}`;
      yield* tryAssetEntry(
        { entity: singleNeuronSimulation, asset: configAsset, path, ctx, signal },
        failed
      );
    }
  }

  for await (const metadataFileEntry of metadata.getFileEntries()) {
    yield metadataFileEntry;
  }
}
