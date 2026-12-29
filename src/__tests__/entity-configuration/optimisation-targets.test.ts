import { describe, expect, it, vi } from 'vitest';

import { TaskActivityType } from '@/api/entitycore/types/entities/task-activity';
import { AssetLabel } from '@/api/entitycore/types/shared/global';
import { resolveOptimisationTargetEFeaturesId } from '@/entity-configuration/domain/validation/optimisation-targets';

import { seed } from './fake-entitycore';

vi.mock('@/api/entitycore/utils', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  entityCoreApi: async () => (await import('./fake-entitycore')).fakeEntityCoreApi,
}));

const resolve = (assets: object[], file?: object, emodel = 'emodel') => {
  seed(
    {
      'task-activity': [
        {
          id: 'config-generation',
          task_activity_type: TaskActivityType.EModelOptimizationConfigGeneration,
          generated: [{ id: 'emodel' }],
          used: [{ id: 'other-config' }],
        },
        {
          id: 'optimisation',
          task_activity_type: TaskActivityType.EModelOptimizationExecution,
          generated: [{ id: 'emodel' }],
          used: [{ id: 'config' }],
        },
      ],
      'task-config': [{ id: 'config', assets }],
    },
    { file }
  );
  return resolveOptimisationTargetEFeaturesId(emodel, {
    virtualLabId: 'lab',
    projectId: 'project',
  });
};
const CONFIG_FILE = [{ id: 'file', label: AssetLabel.task_config }];
const OPTIMISED = { target_efeatures: { task_result: { id_str: 'efeatures' } } };

describe('resolveOptimisationTargetEFeaturesId', () => {
  it('finds the e-features the e-model was optimised on', async () => {
    expect(await resolve(CONFIG_FILE, OPTIMISED)).toBe('efeatures');
  });

  it.each([
    ['the config has no file', [], undefined],
    ['the file names no e-features', CONFIG_FILE, {}],
    ['the e-features have no result', CONFIG_FILE, { target_efeatures: { task_result: null } }],
  ])('is null when %s', async (_, assets, file) => {
    expect(await resolve(assets, file)).toBeNull();
  });

  it('is null for an e-model that was not optimised on the platform', async () => {
    expect(await resolve(CONFIG_FILE, OPTIMISED, 'uploaded')).toBeNull();
  });
});
