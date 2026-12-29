import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ActivityStatus } from '@/api/entitycore/types/entities/task-activity';
import { AssetLabel } from '@/api/entitycore/types/shared/global';
import {
  getStatusCountMap,
  IonChannelModelingCampaign,
  resolveIonChannelModelingCampaignConfig,
} from '@/entity-configuration/domain/model/ion-channel-modeling-campaign';

import { queriesTo, seed } from './fake-entitycore';

vi.mock('@/api/entitycore/utils', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  entityCoreApi: async () => (await import('./fake-entitycore')).fakeEntityCoreApi,
}));

const context = { virtualLabId: 'lab', projectId: 'project' };

async function listCampaigns(filters?: { id__in: string[] }) {
  const response = await IonChannelModelingCampaign.api.query.list?.({ context, filters });
  return (response?.data ?? []) as Parameters<typeof getStatusCountMap>[0][];
}

describe('ion channel modeling campaigns', () => {
  beforeEach(() => {
    const execution = (id: string, status: string, day: number) => ({
      id,
      status,
      creation_date: `2026-01-0${day}T00:00:00Z`,
      used: [{ id: 'ran' }],
    });
    seed({
      'ion-channel-modeling-campaign': [{ id: 'campaign' }, { id: 'empty' }],
      'ion-channel-modeling-config': [
        { id: 'ran', ion_channel_modeling_campaign_id: 'campaign' },
        { id: 'never-ran', ion_channel_modeling_campaign_id: 'campaign' },
      ],
      'ion-channel-modeling-execution': [
        execution('latest', ActivityStatus.DONE, 2),
        execution('first', ActivityStatus.ERROR, 1),
      ],
    });
  });

  it('carry their configs, each with its executions', async () => {
    const data = await listCampaigns();

    expect(data.map(({ id, configs }) => [id, configs.length])).toEqual([
      ['campaign', 2],
      ['empty', 0],
    ]);
    expect(
      data[0].configs.map(({ id, executions }) => [id, executions.map((run) => run.id)])
    ).toEqual([
      ['ran', ['latest', 'first']],
      ['never-ran', []],
    ]);
  });

  it('count each config once, by its latest execution', async () => {
    const data = await listCampaigns();

    expect(getStatusCountMap(data[0])).toEqual(
      new Map([
        [ActivityStatus.DONE, 1],
        [ActivityStatus.CREATED, 1],
      ])
    );
    expect(getStatusCountMap(data[1])).toEqual(new Map());
  });

  it('are narrowed by a filter', async () => {
    const data = await listCampaigns({ id__in: ['empty'] });

    expect(data.map(({ id }) => id)).toEqual(['empty']);
  });

  it('ask for no config or execution when there is no campaign', async () => {
    seed({});

    expect(await listCampaigns()).toEqual([]);
    expect(queriesTo('ion-channel-modeling-config')).toHaveLength(0);
    expect(queriesTo('ion-channel-modeling-execution')).toHaveLength(0);
  });
});

describe('resolveIonChannelModelingCampaignConfig', () => {
  const resolve = (campaign: object, file?: object) => {
    seed({ 'ion-channel-modeling-campaign': [{ id: 'campaign', ...campaign }] }, { file });
    return resolveIonChannelModelingCampaignConfig({ id: 'campaign', context });
  };
  const assets = [{ id: 'file', label: AssetLabel.campaign_generation_config }];
  const form = { type: 'IonChannelFittingScanConfig', model_type: { type: 'HH' } };

  it('reads the form from the config file, wrapped or not', async () => {
    const input_recordings = [{ id: 'recording' }];
    const expected = { recordingId: 'recording', form };

    expect(await resolve({ assets, input_recordings }, { form })).toEqual(expected);
    expect(await resolve({ assets, input_recordings }, form)).toEqual(expected);
  });

  it('turns the form of an old campaign into the current one', async () => {
    const old = { form: { minf_eq: { type: 'SigFitMInf' } } };

    expect(await resolve({ assets }, old)).toMatchObject({
      form: { model_type: { minf_eq: 'sig_fit_minf' } },
    });
  });

  it('has no form or recording for a campaign without them', async () => {
    expect(await resolve({})).toEqual({ recordingId: null, form: undefined });
  });
});
