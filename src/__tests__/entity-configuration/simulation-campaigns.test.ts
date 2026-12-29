import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CircuitScaleDictionary } from '@/api/entitycore/types/entities/circuit';
import { AssetLabel } from '@/api/entitycore/types/shared/global';
import { IonChannelModelSimulation } from '@/entity-configuration/domain/simulation/ion-channel-model-simulation';
import { MEModelCircuitSimulation } from '@/entity-configuration/domain/simulation/memodel-circuit-simulation';
import { MicrocircuitSimulation } from '@/entity-configuration/domain/simulation/microcircuit-simulation';
import { PairedNeuronCircuitSimulation } from '@/entity-configuration/domain/simulation/paired-neurons-simulation';
import { RegionCircuitSimulation } from '@/entity-configuration/domain/simulation/region-circuit-simulation';
import {
  children,
  rows,
  SimulationCampaign,
  status,
  statusById,
} from '@/entity-configuration/domain/simulation/simulation-campaign';
import { SingeNeuronCircuitSimulation } from '@/entity-configuration/domain/simulation/single-neuron-circuit-simulation';
import { SmallMicrocircuitSimulation } from '@/entity-configuration/domain/simulation/small-microcircuit-simulation';
import { WholeBrainCircuitSimulation } from '@/entity-configuration/domain/simulation/whole-brain-circuit-simulation';

import { queriesTo, seed } from './fake-entitycore';

import type { EntityCoreTypeConfig } from '@/entity-configuration/domain/types';

vi.mock('@/api/entitycore/utils', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  entityCoreApi: async () => (await import('./fake-entitycore')).fakeEntityCoreApi,
}));

const context = { virtualLabId: 'lab', projectId: 'project' };
const CONFIG_ASSET = { id: 'config-file', label: AssetLabel.campaign_generation_config };
const LEGACY_CONFIG = { form: { type: 'SimulationsForm', initialize: { type: 'old' } } };
const MIGRATED_CONFIG = {
  form: {
    type: 'CircuitSimulationScanConfig',
    initialize: { type: 'CircuitSimulationScanConfig.Initialize' },
  },
};

const ofScale = (scale: string) => ({
  entity: { type: 'circuit' },
  circuit: { scale },
});
const MEMODEL = { entity: { type: 'memodel' } };
const ION_CHANNEL = { entity: { type: 'ion_channel_model' } };

const SIMULATIONS: [string, EntityCoreTypeConfig<any, any, any>, object][] = [
  ['single neuron circuit', SingeNeuronCircuitSimulation, ofScale(CircuitScaleDictionary.Single)],
  ['paired neurons', PairedNeuronCircuitSimulation, ofScale(CircuitScaleDictionary.PairNeuron)],
  [
    'small microcircuit',
    SmallMicrocircuitSimulation,
    ofScale(CircuitScaleDictionary.SmallMicrocircuit),
  ],
  ['microcircuit', MicrocircuitSimulation, ofScale(CircuitScaleDictionary.Microcircuit)],
  ['region', RegionCircuitSimulation, ofScale(CircuitScaleDictionary.Region)],
  ['whole brain', WholeBrainCircuitSimulation, ofScale(CircuitScaleDictionary.WholeBrain)],
  ['ME-model', MEModelCircuitSimulation, MEMODEL],
  ['ion channel', IonChannelModelSimulation, ION_CHANNEL],
];

describe.each(SIMULATIONS)('%s simulation campaign', (_name, entity, kind) => {
  const { query } = entity.api;
  const models = [{ id: 'model', scale: 'any' }];

  beforeEach(() => {
    seed(
      {
        'simulation-campaign': [
          { id: 'campaign', entity_id: 'model', assets: [CONFIG_ASSET], ...kind },
          { id: 'no-config', entity_id: 'deleted-model', assets: [], ...kind },
          { id: 'other', entity_id: 'model', entity: { type: 'x' }, circuit: { scale: 'x' } },
        ],
        simulation: [{ id: 'sim', simulation_campaign_id: 'campaign', entity_id: 'model' }],
        circuit: models,
        memodel: models,
      },
      { 'config-file': LEGACY_CONFIG }
    );
  });

  it('lists and counts only its own campaigns', async () => {
    const listed = await query.list?.({ context });

    expect(listed?.data.map((row: { id: string }) => row.id)).toEqual(['campaign', 'no-config']);
    expect(await query.count?.({ context })).toBe(2);
  });

  it('resolves the campaign with its first simulation and its config', async () => {
    expect(await query.resolve?.({ id: 'campaign', context })).toMatchObject({
      campaign: { id: 'campaign' },
      simulation: { id: 'sim' },
      config: { form: expect.any(Object) },
    });
  });

  it('expands into its simulations', async () => {
    const expanded = await entity.api.expandRow?.({ id: 'campaign' }, context);

    expect(expanded).toEqual([expect.objectContaining({ id: 'sim' })]);
  });
});

describe('campaigns on a model', () => {
  const withModel = SIMULATIONS.filter(([, entity]) => entity !== IonChannelModelSimulation);

  beforeEach(() => {
    const campaigns = SIMULATIONS.flatMap(([name, , kind]) => [
      { id: `${name} kept`, entity_id: 'model', assets: [CONFIG_ASSET], ...kind },
      { id: `${name} orphan`, entity_id: 'deleted-model', assets: [], ...kind },
    ]);
    seed(
      {
        'simulation-campaign': campaigns,
        simulation: campaigns.map(({ id }) => ({
          id: `sim of ${id}`,
          simulation_campaign_id: id,
          entity_id: 'model',
        })),
        circuit: [{ id: 'model' }],
        memodel: [{ id: 'model' }],
      },
      { 'config-file': LEGACY_CONFIG }
    );
  });

  it.each(withModel)('%s: the list carries the model, or null once it is gone', async (_, e) => {
    const listed = await e.api.query.list?.({ context });

    expect(listed?.data.map((row: { circuit: unknown }) => row.circuit)).toEqual([
      { id: 'model' },
      null,
    ]);
  });

  it.each(withModel)('%s: resolves the model it ran on', async (name, e) => {
    const resolved = await e.api.query.resolve?.({ id: `${name} kept`, context });

    expect(resolved).toMatchObject({ entity: { id: 'model' } });
  });
});

describe('simulation config file', () => {
  const required = SIMULATIONS.filter(
    ([, entity]) => ![MicrocircuitSimulation, RegionCircuitSimulation].includes(entity as never)
  );

  it.each(required)('%s: a campaign without one fails with a clear error', async (_, e) => {
    seed({ 'simulation-campaign': [{ id: 'campaign', entity_id: 'model', assets: [] }] });

    await expect(e.api.query.resolve?.({ id: 'campaign', context })).rejects.toThrow(
      'No campaign config asset found'
    );
  });
});

describe('SimulationCampaign', () => {
  const { resolve } = SimulationCampaign.api.query;
  const seedCampaign = (type: string, scale: string, assets: object[]) =>
    seed(
      {
        'simulation-campaign': [{ id: 'campaign', entity_id: 'model', assets }],
        simulation: [{ id: 'sim', simulation_campaign_id: 'campaign', entity_id: 'model' }],
        entity: [{ id: 'model', type }],
        circuit: [{ id: 'model', scale }],
        memodel: [{ id: 'model', name: 'ME-model' }],
      },
      { 'config-file': LEGACY_CONFIG }
    );

  it('renames the config of campaigns made before scan configs', async () => {
    seedCampaign('circuit', 'single', [CONFIG_ASSET]);

    expect(await resolve?.({ id: 'campaign', context })).toMatchObject({ config: MIGRATED_CONFIG });
  });

  it('loads the model from the right place for its type', async () => {
    seedCampaign('memodel', 'single', [CONFIG_ASSET]);

    expect(await resolve?.({ id: 'campaign', context })).toMatchObject({
      entity: { name: 'ME-model' },
    });
    expect(queriesTo('circuit')).toHaveLength(0);
  });

  it.each([
    CircuitScaleDictionary.Microcircuit,
    CircuitScaleDictionary.Region,
  ])('a %s campaign may have no config', async (scale) => {
    seedCampaign('circuit', scale, []);

    expect(await resolve?.({ id: 'campaign', context })).toMatchObject({
      entity: { id: 'model' },
      config: null,
    });
  });

  it('a smaller circuit may not', async () => {
    seedCampaign('circuit', CircuitScaleDictionary.PairNeuron, []);

    await expect(resolve?.({ id: 'campaign', context })).rejects.toThrow(
      'No campaign config asset found'
    );
  });
});

describe('simulations of a campaign', () => {
  const simulation = (name: string, ready = true) => ({
    id: name,
    name,
    simulation_campaign_id: 'campaign',
    assets: ready ? [{ label: AssetLabel.sonata_simulation_config }] : [],
  });
  const execution = (id: string, simulationId: string, state: string, day: number) => ({
    id,
    status: state,
    creation_date: `2026-01-0${day}T00:00:00Z`,
    used: [{ id: simulationId }],
  });

  beforeEach(() => {
    seed({
      simulation: [
        simulation('sim 10'),
        simulation('sim 2'),
        simulation('sim 1', false),
        { ...simulation('elsewhere'), simulation_campaign_id: 'other' },
      ],
      'simulation-execution': [
        execution('retry', 'sim 2', 'running', 2),
        execution('failed', 'sim 2', 'error', 1),
      ],
    });
  });

  it('are ordered by name with 2 before 10', async () => {
    const { data } = await children({ id: 'campaign', context });

    expect(data.map(({ name }) => name)).toEqual(['sim 1', 'sim 2', 'sim 10']);
  });

  it('take the status of the latest run; without a run, "created" needs a config file', async () => {
    const list = await rows({ id: 'campaign', context });

    expect(list.map((row) => [row.name, row.status])).toEqual([
      ['sim 1', 'error'],
      ['sim 2', 'running'],
      ['sim 10', 'created'],
    ]);
  });

  it('are counted by status', async () => {
    expect(await status({ id: 'campaign', context })).toEqual(
      new Map([
        ['error', 1],
        ['running', 1],
        ['created', 1],
      ])
    );
  });

  it.each([
    ['sim 1', 'error'],
    ['sim 2', 'running'],
    ['sim 10', 'created'],
  ])('statusById(%s) is %s', async (id, expected) => {
    expect(await statusById({ id, context })).toBe(expected);
  });

  it('are all loaded when they fill more than one page', async () => {
    const many = Array.from({ length: 100 }, (_, i) => simulation(`sim ${i}`));
    seed({ simulation: many });

    expect(await rows({ id: 'campaign', context })).toHaveLength(100);
    expect(queriesTo('simulation').map(({ page }) => page)).toEqual([1, 2]);
  });
});
