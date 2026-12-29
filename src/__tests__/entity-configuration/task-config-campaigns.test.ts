import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ActivityStatus } from '@/api/entitycore/types/entities/task-activity';
import { TaskConfigType } from '@/api/entitycore/types/entities/task-config';
import { AssetLabel } from '@/api/entitycore/types/shared/global';
import { EFeatureExtractionCampaign } from '@/entity-configuration/domain/extraction/efeature-extraction-campaign';
import { CircuitExtractionCampaign } from '@/entity-configuration/domain/extraction/extraction-campaign';
import { EModelOptimizationCampaign } from '@/entity-configuration/domain/optimization/emodel-optimization-campaign';
import { CircuitSimplificationCampaign } from '@/entity-configuration/domain/processing/circuit-simplification-campaign';
import { SkeletonizationCampaign } from '@/entity-configuration/domain/processing/skeletonization-campaign';
import { EModelValidationCampaign } from '@/entity-configuration/domain/validation/emodel-validation-campaign';

import { seed } from './fake-entitycore';

import type { EntityCoreTypeConfig } from '@/entity-configuration/domain/types';

vi.mock('@/api/entitycore/utils', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  entityCoreApi: async () => (await import('./fake-entitycore')).fakeEntityCoreApi,
}));

const context = { virtualLabId: 'lab', projectId: 'project' };
const INPUTS = [{ id: 'input-1' }, { id: 'input-2' }];

const CAMPAIGNS: [string, EntityCoreTypeConfig<any, any, any>, string, object, object][] = [
  [
    'circuit extraction',
    CircuitExtractionCampaign,
    TaskConfigType.CircuitExtractionCampaign,
    { circuitId: 'input-1' },
    { circuitId: null },
  ],
  [
    'e-feature extraction',
    EFeatureExtractionCampaign,
    TaskConfigType.EFeatureExtractionCampaign,
    { recordingIds: ['input-1', 'input-2'] },
    { recordingIds: [] },
  ],
  [
    'e-model optimisation',
    EModelOptimizationCampaign,
    TaskConfigType.EModelOptimizationCampaign,
    { inputIds: ['input-1', 'input-2'] },
    { inputIds: [] },
  ],
  [
    'e-model validation',
    EModelValidationCampaign,
    TaskConfigType.EModelValidationCampaign,
    { inputIds: ['input-1', 'input-2'] },
    { inputIds: [] },
  ],
  [
    'skeletonization',
    SkeletonizationCampaign,
    TaskConfigType.SkeletonizationCampaign,
    { emCellMeshId: 'input-1' },
    { emCellMeshId: null },
  ],
  [
    'circuit simplification',
    CircuitSimplificationCampaign,
    TaskConfigType.CircuitSimplificationCampaign,
    { sourceEntityId: 'input-1' },
    { sourceEntityId: null },
  ],
];

describe.each(CAMPAIGNS)('%s campaign', (_name, entity, type, inputs, noInputs) => {
  const { query, expandRow } = entity.api;

  beforeEach(() => {
    seed(
      {
        'task-config': [
          {
            id: 'campaign',
            task_config_type: type,
            assets: [
              { id: 'other-file', label: 'other' },
              { id: 'config-file', label: AssetLabel.task_config },
            ],
          },
          { id: 'empty', task_config_type: type },
          { id: 'of-another-type', task_config_type: 'something__campaign' },
          { id: 'config', task_config_generator_id: 'campaign', inputs: INPUTS },
        ],
        'task-activity': [
          {
            id: 'run',
            status: ActivityStatus.DONE,
            creation_date: '2026-01-01T00:00:00Z',
            used: [{ id: 'config' }],
          },
        ],
      },
      { 'config-file': { type: 'ScanConfig' }, 'other-file': { type: 'wrong file' } }
    );
  });

  it('lists and counts only its own campaigns', async () => {
    const listed = await query.list?.({ context, withFacets: true });

    expect(listed?.data.map((row: { id: string }) => row.id)).toEqual(['campaign', 'empty']);
    expect(listed?.pagination.total_items).toBe(2);
    expect(listed?.facets).toEqual({});
    expect(await query.count?.({ context })).toBe(2);
  });

  it('narrows the list and the count with a filter', async () => {
    const filters = { id__in: ['empty'], within_brain_region_brain_region_id: 'ca1' };
    const listed = await query.list?.({ context, filters });

    expect(listed?.data.map((row: { id: string }) => row.id)).toEqual(['empty']);
    expect(await query.count?.({ context, filters })).toBe(1);
  });

  it('resolves the campaign with its config file and inputs', async () => {
    expect(await query.resolve?.({ id: 'campaign', context })).toEqual({
      campaign: expect.objectContaining({ id: 'campaign' }),
      config: { type: 'ScanConfig' },
      ...inputs,
    });
  });

  it('resolves a campaign that has no config file and no generated config yet', async () => {
    expect(await query.resolve?.({ id: 'empty', context })).toEqual({
      campaign: expect.objectContaining({ id: 'empty' }),
      config: null,
      ...noInputs,
    });
  });

  it('counts its statuses and expands into its runs', async () => {
    const status = await query.status?.({ id: 'campaign', context });
    const rows = await expandRow?.({ id: 'campaign' }, context);

    expect(status).toEqual(new Map([[ActivityStatus.DONE, 1]]));
    expect(rows).toEqual([expect.objectContaining({ id: 'config:run' })]);
  });
});
