import { beforeEach, describe, expect, it, vi } from 'vitest';

import ApiError from '@/api/error';
import { executeDeletePlan, resolveDeletePlan } from '@/features/entity-delete/server';
import { DeleteFailure } from '@/features/entity-delete/types';

const mocks = vi.hoisted(() => ({
  getEntityByRoute: vi.fn(),
  getEntitiesByRoute: vi.fn(),
  deleteByRoute: vi.fn(),
  captureException: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@sentry/nextjs', () => ({ captureException: mocks.captureException }));
vi.mock('@/api/entitycore/queries/general/entity', () => ({
  getEntityByRoute: mocks.getEntityByRoute,
  getEntitiesByRoute: mocks.getEntitiesByRoute,
  deleteByRoute: mocks.deleteByRoute,
}));
vi.mock('@/api/entitycore/queries/general/derivation', () => ({
  searchDerivations: async () => ({ data: [] }),
}));
vi.mock('@/api/virtual-lab-svc/queries/user', () => ({
  getUserGroups: async () => ({ data: { groups: [] } }),
}));
vi.mock('@/auth', () => ({ auth: async () => ({ user: { id: 'user-1' } }) }));

const base = {
  authorized_public: false,
  authorized_project_id: '00000000-0000-4000-8000-0000000000aa',
  created_by: { id: 'user-1' },
};
const memodel = {
  ...base,
  id: '00000000-0000-4000-8000-000000000001',
  type: 'memodel',
  name: 'L5',
};
const emodel = {
  ...base,
  id: '00000000-0000-4000-8000-000000000006',
  type: 'emodel',
  name: 'cADpyr',
};
const config = {
  ...base,
  id: '00000000-0000-4000-8000-000000000002',
  type: 'task_config',
  name: 'ME-model build: L5',
  task_config_type: 'memodel_build__config',
  task_config_generator_id: null,
  inputs: [],
};
const run = {
  ...base,
  id: '00000000-0000-4000-8000-000000000003',
  task_activity_type: 'emodel_optimization__execution',
  used: [{ id: config.id, type: 'task_config' }],
  generated: [
    { id: memodel.id, type: 'memodel' },
    { id: emodel.id, type: 'emodel' },
  ],
};
const results = [
  ['00000000-0000-4000-8000-000000000004', memodel.id],
  ['00000000-0000-4000-8000-000000000005', emodel.id],
].map(([id, holder]) => ({
  ...base,
  id,
  type: 'validation_result',
  name: id,
  validated_entity_id: holder,
}));
const input = {
  extendedType: 'memodel' as const,
  id: memodel.id,
  virtualLabId: '00000000-0000-4000-8000-0000000000bb',
  projectId: base.authorized_project_id,
};
const allIds = [memodel.id, emodel.id, ...results.map(({ id }) => id), run.id];

function serve(extraConfigs: unknown[] = []) {
  mocks.getEntityByRoute.mockImplementation(async ({ id }: { id: string }) => {
    if (id === memodel.id) return memodel;
    if (id === emodel.id) return emodel;
    throw new ApiError('Not found', { status: 404 });
  });
  mocks.getEntitiesByRoute.mockImplementation(
    async ({ route, queryParams }: { route: string; queryParams: Record<string, unknown> }) => {
      if (route === 'task-config') return { data: [config, ...extraConfigs] };
      if (route === 'task-activity' && queryParams.generated__id === memodel.id) {
        return { data: [run] };
      }
      if (route === 'validation-result') {
        return {
          data: results.filter(
            ({ validated_entity_id }) => validated_entity_id === queryParams.validated_entity_id
          ),
        };
      }
      return { data: [] };
    }
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.deleteByRoute.mockResolvedValue(undefined);
  serve();
});

const deletedRoutes = () =>
  mocks.deleteByRoute.mock.calls.map((call) => {
    const [{ route, id }] = call as [{ route: string; id: string }];
    return [route, id];
  });

describe('resolveDeletePlan', () => {
  it('refuses a type that has no Delete, without asking entitycore', async () => {
    const result = await resolveDeletePlan({ ...input, extendedType: 'simulation_campaign' });

    expect(result).toEqual({ ok: false, reason: DeleteFailure.NotDeletable });
    expect(mocks.getEntityByRoute).not.toHaveBeenCalled();
  });

  it('answers not found for an entity that is gone', async () => {
    const result = await resolveDeletePlan({
      ...input,
      id: '00000000-0000-4000-8000-0000000000ff',
    });

    expect(result).toEqual({ ok: false, reason: DeleteFailure.NotFound });
  });
});

describe('executeDeletePlan', () => {
  it('deletes the results of every holder, the ME-model, the E-model, then the run', async () => {
    const result = await executeDeletePlan({ ...input, confirmedIds: allIds });

    expect(result.ok).toBe(true);
    expect(deletedRoutes()).toEqual([
      ['validation-result', results[0].id],
      ['validation-result', results[1].id],
      ['memodel', memodel.id],
      ['emodel', emodel.id],
      ['task-activity', run.id],
    ]);
  });

  it('deletes nothing when the set differs from the one the user confirmed', async () => {
    const result = await executeDeletePlan({ ...input, confirmedIds: [memodel.id, run.id] });

    expect(result).toMatchObject({ ok: false, reason: DeleteFailure.Changed });
    expect(mocks.deleteByRoute).not.toHaveBeenCalled();
  });

  it('deletes nothing when a workflow now lists the ME-model as an input', async () => {
    serve([{ ...config, id: '00000000-0000-4000-8000-000000000009', inputs: [memodel] }]);

    const result = await executeDeletePlan({ ...input, confirmedIds: allIds });

    expect(result).toMatchObject({ ok: false, reason: DeleteFailure.Blocked });
    expect(mocks.deleteByRoute).not.toHaveBeenCalled();
  });

  it('counts an item that is already gone as deleted', async () => {
    mocks.deleteByRoute.mockImplementation(async ({ id }: { id: string }) => {
      if (id === results[0].id) throw new ApiError('Not found', { status: 404 });
    });

    const result = await executeDeletePlan({ ...input, confirmedIds: allIds });

    expect(result.ok).toBe(true);
  });

  it('stops at a refused delete, keeps the run, and reports what is left', async () => {
    mocks.deleteByRoute.mockImplementation(async ({ id }: { id: string }) => {
      if (id === memodel.id) throw new ApiError('Conflict', { status: 409 });
    });

    const result = await executeDeletePlan({ ...input, confirmedIds: allIds });

    expect(result).toMatchObject({ ok: false, reason: DeleteFailure.Partial });
    expect(
      result.ok === false && 'remaining' in result && result.remaining.map(({ id }) => id)
    ).toEqual([memodel.id, emodel.id, run.id]);
    expect(deletedRoutes().map(([route]) => route)).not.toContain('task-activity');
    expect(mocks.captureException).toHaveBeenCalledOnce();
  });
});
