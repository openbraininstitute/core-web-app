import { describe, expect, it } from 'vitest';

import {
  blockerReason,
  buildDeletePlan,
  collectOutputs,
  conversionConfigsOf,
  DeleteFailedError,
  generatingRunsOf,
  goesWithOf,
  orderDeletes,
} from '@/features/entity-delete/helpers';
import {
  DeleteBlockerKind,
  DeleteFailure,
  DeleteItemRole,
  type IDeleteActivity,
  type IDeleteFacts,
  type IDeleteNode,
  type IDeleteTaskConfig,
  MAX_DELETE_ITEMS,
  type TDeleteItem,
  type TDeletePlan,
  type TNestedEntity,
} from '@/features/entity-delete/types';

const USER = 'user-1';

const node = (id: string, type: string, extra: Partial<IDeleteNode> = {}): IDeleteNode => ({
  id,
  type,
  name: id,
  authorized_public: false,
  authorized_project_id: 'project-1',
  created_by: { id: USER },
  ...extra,
});

const ref = ({ id, type }: IDeleteNode): TNestedEntity => ({ id, type });

const run = (
  id: string,
  used: readonly TNestedEntity[],
  generated: readonly TNestedEntity[],
  extra: Partial<IDeleteActivity> = {}
): IDeleteActivity => ({
  ...node(id, 'task_activity'),
  task_activity_type: 'memodel_build__execution',
  used,
  generated,
  ...extra,
});

const config = (
  id: string,
  inputs: readonly TNestedEntity[],
  extra: Partial<IDeleteTaskConfig> = {}
): IDeleteTaskConfig => ({
  ...node(id, 'task_config'),
  name: `Config ${id}`,
  task_config_type: 'memodel_build__config',
  task_config_generator_id: null,
  inputs,
  ...extra,
});

const memodel = node('memodel-1', 'memodel', { name: 'L5 TPC' });
const emodel = node('emodel-1', 'emodel', { name: 'cADpyr' });
const taskResult = node('result-1', 'task_result', { name: 'Optimization summary' });
const morphology = node('morph-1', 'cell_morphology');
const validations = [node('vr-1', 'validation_result'), node('vr-2', 'validation_result')];
const campaign = config('campaign-1', [], { name: 'E-model optimization: cADpyr' });
const coordinate = config('config-1', [ref(morphology)], {
  task_config_generator_id: campaign.id,
});
const optimizationRun = run(
  'run-1',
  [ref(coordinate)],
  [ref(taskResult), ref(emodel), ref(memodel), ref(validations[0])]
);

const reasonOf = ({ blocker }: TDeletePlan) =>
  blocker ? blockerReason(blocker, memodel.id) : null;

function facts(overrides: Partial<IDeleteFacts> = {}): IDeleteFacts {
  return {
    entity: memodel,
    entityTypeLabel: 'ME-model',
    runs: [optimizationRun],
    outputs: [taskResult, emodel, validations[0]],
    dependents: [validations[1]],
    configs: [campaign, coordinate],
    conversionConfigs: [],
    conversionRuns: [],
    legacyCampaigns: [],
    usingActivities: [],
    referrers: [],
    userId: USER,
    isProjectAdmin: false,
    ...overrides,
  };
}

describe('generatingRunsOf and collectOutputs', () => {
  it('takes every other output of the run that made the entity', () => {
    const runs = generatingRunsOf(memodel.id, [optimizationRun], [campaign, coordinate]);

    expect(runs).toEqual([optimizationRun]);
    expect(collectOutputs(memodel.id, runs, [coordinate]).map(({ id }) => id)).toEqual([
      taskResult.id,
      emodel.id,
      validations[0].id,
    ]);
  });

  it('leaves out what the run only changed in place, such as a validated E-model', () => {
    const validationConfig = config('config-2', [ref(emodel)]);
    const validationRun = run(
      'run-2',
      [ref(validationConfig)],
      [ref(taskResult), ref(emodel), ref(validations[0])]
    );

    expect(
      collectOutputs(taskResult.id, [validationRun], [validationConfig]).map(({ id }) => id)
    ).toEqual([validations[0].id]);
  });

  it('skips config-generation activities and runs that used the entity as an input', () => {
    const generation = run('run-3', [], [ref(memodel)], {
      task_activity_type: 'memodel_build__config_generation',
    });
    const inPlace = run('run-4', [ref(memodel)], [ref(memodel)]);

    expect(generatingRunsOf(memodel.id, [generation, inPlace], [])).toEqual([]);
  });

  it('finds a mesh conversion config by its input', () => {
    const mesh = node('mesh-1', 'em_cell_mesh');
    const conversion = config('config-3', [ref(mesh)], {
      task_config_type: 'em_cell_mesh_conversion__config',
    });

    expect(conversionConfigsOf(ref(mesh), [conversion, coordinate])).toEqual([conversion]);
    expect(conversionConfigsOf(ref(memodel), [conversion])).toEqual([]);
  });
});

describe('buildDeletePlan', () => {
  it('lists the entity, the other outputs, the results and the run', () => {
    const plan = buildDeletePlan(facts());

    expect(plan.blocker).toBeNull();
    expect(plan.name).toBe('L5 TPC');
    expect(plan.items.map(({ id, role }) => [id, role])).toEqual([
      [memodel.id, DeleteItemRole.Selected],
      [taskResult.id, DeleteItemRole.Output],
      [emodel.id, DeleteItemRole.Output],
      [validations[0].id, DeleteItemRole.Output],
      [validations[1].id, DeleteItemRole.Dependent],
      [optimizationRun.id, DeleteItemRole.Run],
    ]);
    expect(plan.items.at(-1)?.name).toBe('E-model optimization: cADpyr');
  });

  it('blocks a public entity in the set', () => {
    const plan = buildDeletePlan(
      facts({ outputs: [taskResult, { ...emodel, authorized_public: true }] })
    );

    expect(plan.blocker).toMatchObject({ kind: DeleteBlockerKind.Public, entityId: emodel.id });
  });

  it('blocks an output that another workflow lists as an input, and names both', () => {
    const other = config('config-9', [ref(emodel)], { name: 'ME-model build: L4 SSC' });
    const plan = buildDeletePlan(facts({ configs: [campaign, coordinate, other] }));

    expect(plan.blocker).toMatchObject({
      kind: DeleteBlockerKind.WorkflowInput,
      entityId: emodel.id,
      byName: 'ME-model build: L4 SSC',
    });
    expect(reasonOf(plan)).toBe(
      'This ME-model cannot be deleted because the E-model “cADpyr” that would be deleted with it is an input of the workflow “ME-model build: L4 SSC”.'
    );
  });

  it('does not count a mesh conversion config as another workflow', () => {
    const mesh = node('mesh-1', 'em_cell_mesh', { name: '864691135' });
    const conversion = config('config-3', [ref(mesh)], {
      task_config_type: 'em_cell_mesh_conversion__config',
    });
    const conversionRun = run('run-5', [ref(conversion)], []);
    const plan = buildDeletePlan(
      facts({
        entity: mesh,
        entityTypeLabel: 'EM mesh',
        runs: [],
        outputs: [],
        dependents: [],
        configs: [conversion],
        conversionConfigs: [conversion],
        conversionRuns: [conversionRun],
      })
    );

    expect(plan.blocker).toBeNull();
    expect(plan.items.map(({ role }) => role)).toEqual([
      DeleteItemRole.Selected,
      DeleteItemRole.Config,
      DeleteItemRole.Run,
    ]);
  });

  it('blocks a mesh whose conversion config also converts another mesh', () => {
    const mesh = node('mesh-1', 'em_cell_mesh', { name: '864691135' });
    const other = node('mesh-2', 'em_cell_mesh');
    const conversion = config('config-3', [ref(mesh), ref(other)], {
      task_config_type: 'em_cell_mesh_conversion__config',
      name: 'Mesh conversion',
    });
    const plan = buildDeletePlan(
      facts({
        entity: mesh,
        entityTypeLabel: 'EM mesh',
        runs: [],
        outputs: [],
        dependents: [],
        configs: [conversion],
        conversionConfigs: [conversion],
      })
    );

    expect(plan.blocker).toMatchObject({
      kind: DeleteBlockerKind.WorkflowInput,
      entityId: mesh.id,
      byName: 'Mesh conversion',
    });
  });

  it('blocks a delete with more items than one confirmation can carry', () => {
    const many = Array.from({ length: MAX_DELETE_ITEMS }, (_, index) =>
      node(`vr-many-${index}`, 'validation_result')
    );
    const plan = buildDeletePlan(facts({ dependents: many }));

    expect(plan.items.length).toBeGreaterThan(MAX_DELETE_ITEMS);
    expect(reasonOf(plan)).toBe(
      'This ME-model cannot be deleted because it would also delete more than 1,000 linked items, more than one delete can handle.'
    );
  });

  it('blocks an entity a validation run used, and one a run outside the set used', () => {
    const validation = run('validation-1', [ref(memodel)], [], { type: 'validation' });
    expect(buildDeletePlan(facts({ usingActivities: [validation] })).blocker).toMatchObject({
      kind: DeleteBlockerKind.UsedByRun,
      byTypeLabel: 'Validation',
    });

    const later = run('run-7', [ref(coordinate), ref(emodel)], [], {
      task_activity_type: 'single_neuron_simulation__execution',
    });
    expect(buildDeletePlan(facts({ usingActivities: [later] })).blocker).toMatchObject({
      kind: DeleteBlockerKind.WorkflowInput,
      entityId: emodel.id,
    });
  });

  it('ignores the set’s own runs among the activities that use an item', () => {
    expect(buildDeletePlan(facts({ usingActivities: [optimizationRun] })).blocker).toBeNull();
  });

  it('blocks an entity another entity refers to, unless the referrer is deleted too', () => {
    const rebuilt = { id: 'memodel-2', type: 'memodel', name: 'Rebuilt' };
    const blocked = buildDeletePlan(facts({ referrers: [{ itemId: emodel.id, node: rebuilt }] }));
    expect(reasonOf(blocked)).toBe(
      'This ME-model cannot be deleted because the E-model “cADpyr” that would be deleted with it is used by the ME-model “Rebuilt”. Delete the ME-model “Rebuilt” first, then try again.'
    );

    const inside = buildDeletePlan(
      facts({ referrers: [{ itemId: emodel.id, node: ref(memodel) }] })
    );
    expect(inside.blocker).toBeNull();

    const untyped = buildDeletePlan(
      facts({ referrers: [{ itemId: emodel.id, node: { id: 'derived-1', type: '' } }] })
    );
    expect(reasonOf(untyped)).toBe(
      'This ME-model cannot be deleted because another entity uses the E-model “cADpyr” that would be deleted with it.'
    );

    const campaignUse = buildDeletePlan(
      facts({
        referrers: [
          { itemId: memodel.id, node: { id: 'sc-1', type: 'simulation_campaign', name: 'Test' } },
        ],
      })
    );
    expect(reasonOf(campaignUse)).toBe(
      'This ME-model cannot be deleted because it is used by the simulation campaign “Test”.'
    );
  });

  it('blocks an item someone else created unless the user is a project admin', () => {
    const foreign = facts({ dependents: [{ ...validations[1], created_by: { id: 'someone' } }] });

    expect(buildDeletePlan(foreign).blocker).toMatchObject({ kind: DeleteBlockerKind.NotAllowed });
    expect(buildDeletePlan({ ...foreign, isProjectAdmin: true }).blocker).toBeNull();
  });

  it('checks public before workflow inputs', () => {
    const other = config('config-9', [ref(emodel)]);
    const plan = buildDeletePlan(
      facts({ entity: { ...memodel, authorized_public: true }, configs: [other] })
    );

    expect(reasonOf(plan)).toBe('This ME-model cannot be deleted because it is public.');
  });
});

describe('orderDeletes', () => {
  it('deletes results first, the ME-model before the E-model, and the run last', () => {
    const { items } = buildDeletePlan(facts());
    const groups = orderDeletes(items, new Set()).map((group) => group.map(({ id }) => id));

    expect(groups).toEqual([
      [validations[1].id],
      [validations[0].id],
      [memodel.id],
      [emodel.id],
      [taskResult.id],
      [optimizationRun.id],
    ]);
  });

  it('deletes a mesh’s conversion runs, then its config, then the mesh', () => {
    const mesh = node('mesh-1', 'em_cell_mesh');
    const conversion = config('config-3', [ref(mesh)], {
      task_config_type: 'em_cell_mesh_conversion__config',
    });
    const conversionRun = run('run-5', [ref(conversion)], []);
    const { items } = buildDeletePlan(
      facts({
        entity: mesh,
        runs: [],
        outputs: [],
        dependents: [],
        configs: [conversion],
        conversionConfigs: [conversion],
        conversionRuns: [conversionRun],
      })
    );

    expect(
      orderDeletes(items, new Set([conversionRun.id])).map((group) => group.map(({ id }) => id))
    ).toEqual([[conversionRun.id], [conversion.id], [mesh.id]]);
  });
});

describe('goesWithOf', () => {
  it('names single items and counts results of one type', () => {
    const plan = buildDeletePlan(
      facts({ outputs: [emodel], dependents: [validations[0], validations[1]] })
    );

    expect(goesWithOf(plan.items)).toEqual([
      'E-model: cADpyr',
      '2 validation results',
      'Workflow execution: E-model optimization: cADpyr',
    ]);
  });
  it('merges identical lines, such as two runs of one workflow', () => {
    const second = { ...optimizationRun, id: 'run-8' };
    const plan = buildDeletePlan(
      facts({ outputs: [], dependents: [], runs: [optimizationRun, second] })
    );

    expect(goesWithOf(plan.items)).toEqual([
      'Workflow execution: E-model optimization: cADpyr (2)',
    ]);
  });

  it('counts recording stimuli with their own plural', () => {
    const stimuli = ['s-1', 's-2', 's-3'].map((id) => node(id, 'electrical_recording_stimulus'));
    const plan = buildDeletePlan(facts({ outputs: [], dependents: stimuli, runs: [] }));

    expect(goesWithOf(plan.items)).toEqual(['3 recording stimuli']);
  });
});

describe('DeleteFailedError', () => {
  const item = (id: string, role: TDeleteItem['role'], typeLabel = 'ME-model'): TDeleteItem => ({
    id,
    type: 'memodel',
    typeLabel,
    name: id,
    role,
  });

  it('asks to delete again only while the selected entity is left', () => {
    const selectedLeft = new DeleteFailedError({
      ok: false,
      reason: DeleteFailure.Partial,
      deleted: [item('vr-1', DeleteItemRole.Dependent, 'Validation result')],
      remaining: [item('L5', DeleteItemRole.Selected)],
    });
    expect(selectedLeft.message).toBe(
      '1 of 2 items were deleted. Not deleted: ME-model “L5”. Delete the entity again to finish.'
    );

    const selectedGone = new DeleteFailedError({
      ok: false,
      reason: DeleteFailure.Partial,
      deleted: [item('L5', DeleteItemRole.Selected)],
      remaining: [item('Build', DeleteItemRole.Run, 'Workflow execution')],
    });
    expect(selectedGone.message).toBe(
      '1 of 2 items were deleted. Not deleted: workflow execution “Build”.'
    );
  });
});
