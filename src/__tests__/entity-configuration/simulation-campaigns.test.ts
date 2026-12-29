import { beforeEach, describe, expect, it, vi } from 'vitest';

import { CircuitScaleDictionary } from '@/api/entitycore/types/entities/circuit';
import { ActivityStatus } from '@/api/entitycore/types/entities/task-activity';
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
const OTHER_ASSET = { id: 'other-file', label: 'other' };
const CONFIG_ASSET = { id: 'config-file', label: AssetLabel.campaign_generation_config };
const LEGACY_CONFIG = { form: { type: 'SimulationsForm', initialize: { type: 'old' } } };
const MIGRATED_CONFIG = {
  form: {
    type: 'CircuitSimulationScanConfig',
    initialize: { type: 'CircuitSimulationScanConfig.Initialize' },
  },
};

const SIMULATION_ROWS = [
  { id: 'elsewhere', simulation_campaign_id: 'other', entity_id: 'model' },
  { id: 'sim', simulation_campaign_id: 'campaign', entity_id: 'model' },
];
const NOT_RENAMED: unknown[] = [MicrocircuitSimulation, MEModelCircuitSimulation];

const ofScale = (scale: string) => ({
  entity: { type: 'circuit' },
  circuit: { scale },
});
const MEMODEL = { entity: { type: 'memodel' } };
const ION_CHANNEL = { entity: { type: 'ion_channel_model' } };

type TKind = { entity: { type: string }; circuit?: { scale: string } };

const SIMULATIONS: [string, EntityCoreTypeConfig<any, any, any>, TKind][] = [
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
          { id: 'campaign', entity_id: 'model', assets: [OTHER_ASSET, CONFIG_ASSET], ...kind },
          { id: 'no-config', entity_id: 'deleted-model', assets: [], ...kind },
          { id: 'other', entity_id: 'model', entity: { type: 'x' }, circuit: { scale: 'x' } },
        ],
        simulation: SIMULATION_ROWS,
        circuit: models,
        memodel: models,
      },
      { 'config-file': LEGACY_CONFIG, 'other-file': {} }
    );
  });

  it('lists and counts only its own campaigns', async () => {
    const listed = await query.list?.({ context, withFacets: true });

    expect(listed?.data.map((row: { id: string }) => row.id)).toEqual(['campaign', 'no-config']);
    expect(listed?.pagination.total_items).toBe(2);
    expect(listed?.facets).toEqual({});
    expect(await query.count?.({ context })).toBe(2);
  });

  it('narrows the list and the count with a filter', async () => {
    const filters = { id__in: ['no-config'], within_brain_region_brain_region_id: 'ca1' };
    const listed = await query.list?.({ context, filters });

    expect(listed?.data.map((row: { id: string }) => row.id)).toEqual(['no-config']);
    expect(await query.count?.({ context, filters })).toBe(1);
  });

  it('resolves the campaign with its first simulation and its config', async () => {
    expect(await query.resolve?.({ id: 'campaign', context })).toMatchObject({
      campaign: { id: 'campaign' },
      simulation: { id: 'sim' },
      config: NOT_RENAMED.includes(entity) ? LEGACY_CONFIG : MIGRATED_CONFIG,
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
        circuit: [{ id: 'model', type: 'circuit' }],
        memodel: [{ id: 'model', type: 'memodel' }],
      },
      { 'config-file': LEGACY_CONFIG, 'other-file': {} }
    );
  });

  it.each(
    withModel
  )('%s: the list carries the model, or null once it is gone', async (_, e, kind) => {
    const listed = await e.api.query.list?.({ context });

    expect(listed?.data.map((row: { circuit: unknown }) => row.circuit)).toEqual([
      { id: 'model', type: kind.entity.type },
      null,
    ]);
  });

  it.each(withModel)('%s: resolves the model it ran on', async (name, e, kind) => {
    const resolved = await e.api.query.resolve?.({ id: `${name} kept`, context });

    expect(resolved).toMatchObject({ entity: { id: 'model', type: kind.entity.type } });
  });
});

describe('simulation config file', () => {
  const required = SIMULATIONS.filter(([, entity]) => entity !== MicrocircuitSimulation);

  it.each(required)('%s: a campaign without one fails with a clear error', async (_, e) => {
    seed({ 'simulation-campaign': [{ id: 'campaign', entity_id: 'model', assets: [] }] });

    await expect(e.api.query.resolve?.({ id: 'campaign', context })).rejects.toThrow(
      'No campaign config asset found'
    );
  });

  it('microcircuit: a campaign without one still resolves', async () => {
    seed({
      'simulation-campaign': [{ id: 'campaign', entity_id: 'model', assets: [] }],
      simulation: SIMULATION_ROWS,
      circuit: [{ id: 'model' }],
    });

    expect(
      await MicrocircuitSimulation.api.query.resolve?.({ id: 'campaign', context })
    ).toMatchObject({ simulation: { id: 'sim' }, entity: { id: 'model' }, config: null });
  });
});

describe('SimulationCampaign', () => {
  const { resolve } = SimulationCampaign.api.query;
  const seedCampaign = (type: string, scale: string, assets: object[]) =>
    seed(
      {
        'simulation-campaign': [{ id: 'campaign', entity_id: 'model', assets }],
        simulation: SIMULATION_ROWS,
        entity: [{ id: 'model', type }],
        circuit: [{ id: 'model', scale }],
        memodel: [{ id: 'model', name: 'ME-model' }],
      },
      { 'config-file': LEGACY_CONFIG, 'other-file': {} }
    );

  it('renames the config of campaigns made before scan configs', async () => {
    seedCampaign('circuit', 'single', [OTHER_ASSET, CONFIG_ASSET]);

    expect(await resolve?.({ id: 'campaign', context })).toMatchObject({ config: MIGRATED_CONFIG });
  });

  it('loads its first simulation, and the model from the right place for its type', async () => {
    seedCampaign('memodel', 'single', [CONFIG_ASSET]);

    expect(await resolve?.({ id: 'campaign', context })).toMatchObject({
      simulation: { id: 'sim' },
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
        execution('retry', 'sim 2', ActivityStatus.RUNNING, 2),
        execution('failed', 'sim 2', ActivityStatus.ERROR, 1),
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
      ['sim 1', ActivityStatus.ERROR],
      ['sim 2', ActivityStatus.RUNNING],
      ['sim 10', ActivityStatus.CREATED],
    ]);
  });

  it('are counted by status', async () => {
    expect(await status({ id: 'campaign', context })).toEqual(
      new Map([
        [ActivityStatus.ERROR, 1],
        [ActivityStatus.RUNNING, 1],
        [ActivityStatus.CREATED, 1],
      ])
    );
  });

  it.each([
    ['sim 1', ActivityStatus.ERROR],
    ['sim 2', ActivityStatus.RUNNING],
    ['sim 10', ActivityStatus.CREATED],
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
