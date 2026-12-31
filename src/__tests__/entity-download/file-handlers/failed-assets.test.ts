import { beforeEach, describe, expect, it, vi } from 'vitest';

import { EntityTypeDict, type TEntityTypeDict } from '@/api/entitycore/types';
import { AssetLabel } from '@/api/entitycore/types/shared/global';
import ApiError from '@/api/error';
import { getEntityFilesHandlerMap } from '@/features/entity-download/file-handlers';

import {
  collectFileEntries,
  makeAsset,
  makeEntityBase,
  mockSuccessfulDownload,
  pathsOf,
} from '../fixtures';

const { getMock } = vi.hoisted(() => ({ getMock: vi.fn() }));

vi.mock('@/auth-fetch', () => ({
  getSession: async () => ({ user: { username: 'test-user' }, accessToken: 'token' }),
}));

vi.mock('@/api/entitycore/utils', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  entityCoreApi: async () => ({ get: getMock }),
}));

const ENTITY_TYPES = [
  EntityTypeDict.AnalysisNotebookResult,
  EntityTypeDict.AnalysisNotebookTemplate,
  EntityTypeDict.CellMorphology,
  EntityTypeDict.Circuit,
  EntityTypeDict.ElectricalCellRecording,
  EntityTypeDict.EMCellMesh,
  EntityTypeDict.Emodel,
  EntityTypeDict.IonChannelModel,
  EntityTypeDict.IonChannelRecording,
  EntityTypeDict.Memodel,
  EntityTypeDict.SimulatableExtracellularRecordingArray,
  EntityTypeDict.SingleNeuronSimulation,
  EntityTypeDict.SingleNeuronSynaptome,
  EntityTypeDict.SingleNeuronSynaptomeSimulation,
];

const LABELS = [
  AssetLabel.compressed_sonata_circuit,
  AssetLabel.circuit_visualization,
  AssetLabel.emodel_optimization_output,
  AssetLabel.morphology,
  AssetLabel.neuron_hoc,
  AssetLabel.neuron_mechanisms,
  AssetLabel.single_neuron_simulation_data,
  AssetLabel.single_neuron_synaptome_config,
  AssetLabel.single_neuron_synaptome_simulation_data,
];

const isDownload = (url: string) => url.endsWith('/download');
const openAsset = mockSuccessfulDownload();

function makeEntity(id: string) {
  const assets = LABELS.map((label) =>
    makeAsset({ id: `${id}-${label}`, path: `${label}.bin`, label })
  );
  return makeEntityBase({
    id,
    type: EntityTypeDict.CellMorphology,
    assets,
    me_model: { id: `${id}-memodel` },
    emodel: { id: `${id}-emodel` },
    morphology: { id: `${id}-morphology` },
    exemplar_morphology: { id: `${id}-morphology` },
    ion_channel_models: [
      makeEntityBase({ id: `${id}-channel`, type: EntityTypeDict.IonChannelModel, assets }),
    ],
  });
}

function readEntity(url: string) {
  return makeEntity(url.split('/').at(-1) as string);
}

async function collect(entityType: TEntityTypeDict, entityIds: string[], signal?: AbortSignal) {
  const failed: string[] = [];
  const handler = getEntityFilesHandlerMap[entityType];
  if (!handler) throw new Error(`no handler for ${entityType}`);
  const entries = await collectFileEntries(handler(entityIds, undefined, signal, failed));
  return { failed, files: pathsOf(entries).filter((path) => path.startsWith('data/')) };
}

async function collectWithFailedDownload(entityType: TEntityTypeDict, failedIndex?: number) {
  let downloads = 0;
  getMock.mockImplementation(async (url: string) => {
    if (!isDownload(url)) return readEntity(url);
    const index = downloads;
    downloads += 1;
    if (index === failedIndex) throw new ApiError('gone', { status: 404 });
    return openAsset();
  });
  return collect(entityType, ['e1']);
}

describe('assets that fail to download', () => {
  beforeEach(() => {
    getMock.mockReset();
  });

  it.each(ENTITY_TYPES)('%s reports the missing file and keeps the others', async (entityType) => {
    const complete = await collectWithFailedDownload(entityType);

    expect(complete.failed).toEqual([]);
    expect(complete.files).not.toEqual([]);

    for (const [index, missing] of complete.files.entries()) {
      const { files, failed } = await collectWithFailedDownload(entityType, index);

      expect(failed).toEqual([missing]);
      expect(files).toEqual(complete.files.toSpliced(index, 1));
    }
  });

  it.each(ENTITY_TYPES)('%s stops and reports nothing once cancelled', async (entityType) => {
    const controller = new AbortController();
    getMock.mockImplementation(async (url: string) => {
      if (!isDownload(url)) return readEntity(url);
      controller.abort();
      throw controller.signal.reason;
    });

    const { files, failed } = await collect(entityType, ['e1', 'e2'], controller.signal);

    expect(files).toEqual([]);
    expect(failed).toEqual([]);
    expect(getMock.mock.calls.filter(([url]) => url.endsWith('/e2'))).toEqual([]);
  });
});
