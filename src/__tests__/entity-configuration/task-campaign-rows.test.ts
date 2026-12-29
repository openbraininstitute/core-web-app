import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ActivityStatus, TaskActivityType } from '@/api/entitycore/types/entities/task-activity';
import { TaskConfigType } from '@/api/entitycore/types/entities/task-config';
import { getTaskCampaignStatusCountMap, Task } from '@/entity-configuration/domain/task-functions';

import { queriesTo, seed } from './fake-entitycore';

import type { ITaskConfig } from '@/api/entitycore/types/entities/task-config';

vi.mock('@/api/entitycore/utils', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  entityCoreApi: async () => (await import('./fake-entitycore')).fakeEntityCoreApi,
}));

const context = { virtualLabId: 'lab', projectId: 'project' };
const campaignConfigType = TaskConfigType.CircuitExtractionCampaign;

const campaign = (id: string) => ({ id, task_config_type: campaignConfigType });
const config = (id: string, campaignId: string | null) => ({
  id,
  task_config_type: TaskConfigType.CircuitExtractionConfig,
  task_config_generator_id: campaignId,
});
const run = (id: string, configId: string, status: string, day: number) => ({
  id,
  status,
  creation_date: `2026-01-0${day}T00:00:00Z`,
  used: [{ id: configId }],
});

beforeEach(() => {
  seed({
    'task-config': [
      campaign('two-configs'),
      campaign('no-config'),
      config('ran-twice', 'two-configs'),
      config('never-ran', 'two-configs'),
      config('of-nobody', null),
    ],
    'task-activity': [
      run('second', 'ran-twice', 'done', 2),
      run('first', 'ran-twice', 'error', 1),
      run('unrelated', 'of-nobody', 'done', 3),
    ],
  });
});

const TWO_CONFIGS_ROWS = ['ran-twice:second', 'ran-twice:first', 'never-ran:created'];

describe('Task.many', () => {
  it('gives each campaign one row per execution, and one row per config that never ran', async () => {
    const { data, pagination } = await Task.many({ context, campaignConfigType });

    expect(data.map(({ id, rows }) => [id, rows.map((row) => row.id)])).toEqual([
      ['two-configs', TWO_CONFIGS_ROWS],
      ['no-config', []],
    ]);
    expect(pagination.total_items).toBe(2);
    const neverRan = data[0].rows[2];
    expect(neverRan.execution).toBeNull();
    expect(neverRan.provenance.config.id).toBe('never-ran');
  });

  it('keeps every config and execution when there are more than fit on one page', async () => {
    const ids = Array.from({ length: 65 }, (_, i) => `config-${i}`);
    seed({
      'task-config': [campaign('big'), ...ids.map((id) => config(id, 'big'))],
      'task-activity': ids.map((id) => run(`run-${id}`, id, 'done', 1)),
    });

    const { data } = await Task.many({ context, campaignConfigType });

    expect(data[0].rows).toHaveLength(65);
    expect(data[0].rows.every((row) => row.execution)).toBe(true);
  });

  it('drops the brain region filters, which a campaign does not have', async () => {
    const filters = { within_brain_region_brain_region_id: 'ca1', name__ilike: '%a%' };

    await Task.many({ context, campaignConfigType, filters });

    expect(queriesTo('task-config')[0]).toMatchObject({ name__ilike: '%a%' });
    expect(queriesTo('task-config')[0]).not.toHaveProperty('within_brain_region_brain_region_id');
  });

  it('asks for no config or execution when no campaign matches', async () => {
    seed({});

    expect((await Task.many({ context, campaignConfigType })).data).toEqual([]);
    expect(queriesTo('task-config')).toHaveLength(1);
    expect(queriesTo('task-activity')).toHaveLength(0);
  });
});

describe('Task.one', () => {
  it('gives the rows of one campaign', async () => {
    const rows = await Task.one({ id: 'two-configs', context, campaignConfigType });

    expect(rows.map((row) => row.id)).toEqual(TWO_CONFIGS_ROWS);
  });

  it('uses the campaign it is given, even one the server does not have', async () => {
    const given = { id: 'two-configs' } as ITaskConfig<Record<string, unknown>>;

    const rows = await Task.one({ campaign: given, id: 'missing', context, campaignConfigType });

    expect(rows).toHaveLength(3);
  });

  it('gives no row for a campaign without configs', async () => {
    expect(await Task.one({ id: 'no-config', context, campaignConfigType })).toEqual([]);
  });

  it('fails for a campaign that does not exist', async () => {
    await expect(Task.one({ id: 'missing', context, campaignConfigType })).rejects.toThrow('404');
  });
});

describe('campaign statuses', () => {
  const LATEST_PER_CONFIG = [
    [ActivityStatus.DONE, 1],
    [ActivityStatus.CREATED, 1],
  ];

  it('Task.status counts each config once, by its latest execution', async () => {
    const status = await Task.status({ campaignId: 'two-configs', context });

    expect([...status]).toEqual(LATEST_PER_CONFIG);
  });

  it('Task.status is empty for a campaign without configs', async () => {
    expect(await Task.status({ campaignId: 'no-config', context })).toEqual(new Map());
  });

  it('getTaskCampaignStatusCountMap counts the loaded rows the same way', async () => {
    const { data } = await Task.many({ context, campaignConfigType });

    expect([...getTaskCampaignStatusCountMap(data[0])]).toEqual(LATEST_PER_CONFIG);
    expect(getTaskCampaignStatusCountMap(data[1])).toEqual(new Map());
  });
});

describe('Task.count', () => {
  it('counts the campaigns of its type while loading a single row', async () => {
    expect(await Task.count({ context, campaignConfigType })).toBe(2);
    expect(queriesTo('task-config')).toEqual([
      expect.objectContaining({ page: 1, page_size: 1, task_config_type: campaignConfigType }),
    ]);
  });
});

describe('Task.campaignIdOf', () => {
  const executionType = TaskActivityType.EModelOptimizationExecution;
  const configGenerationType = TaskActivityType.EModelOptimizationConfigGeneration;
  const trace = () =>
    Task.campaignIdOf({ id: 'emodel', executionType, configGenerationType, context });
  const activity = (type: string, generated: string, used: object[]) => ({
    id: `${type}-of-${generated}`,
    task_activity_type: type,
    generated: [{ id: generated }],
    used,
  });

  it("reads the campaign from the config's generator, skipping inputs that are not configs", async () => {
    seed({
      'task-activity': [
        activity(executionType, 'emodel', [
          { id: 'morphology', type: 'cell_morphology' },
          { id: 'config', type: 'task_config' },
        ]),
      ],
      'task-config': [config('config', 'campaign')],
    });

    expect(await trace()).toBe('campaign');
  });

  it('falls back to the activity that generated a config without a generator', async () => {
    seed({
      'task-activity': [
        activity(executionType, 'emodel', [{ id: 'config' }]),
        activity(configGenerationType, 'config', [{ id: 'campaign' }]),
      ],
      'task-config': [config('config', null)],
    });

    expect(await trace()).toBe('campaign');
  });

  it('is null when no execution generated the entity', async () => {
    seed({
      'task-activity': [
        activity(executionType, 'another-emodel', [{ id: 'config' }]),
        activity(configGenerationType, 'emodel', [{ id: 'config' }]),
      ],
      'task-config': [config('config', 'campaign')],
    });

    expect(await trace()).toBeNull();
  });
});
