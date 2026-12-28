import { renderHook } from '@testing-library/react';
import sortBy from 'es-toolkit/compat/sortBy';
import { describe, expect, it } from 'vitest';

import { WorkflowType } from '@/api/entitycore/types/entities/workflow-run';
import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import {
  FilterValueKind,
  GridActionType,
  GridController,
  OperatorId,
} from '@/features/data-grid/core';
import {
  ActivityRegistry,
  ActivityValues,
  getWorkflow,
  getWorkflowRunTarget,
  getWorkflowTypeLabel,
  getWorkflowTypeSortKey,
  WorkflowRunTargets,
  withWorkflowCategoryFilter,
} from '@/ui/segments/workflows/config';
import {
  mustClearWorkflowType,
  useWorkflowCategoryCascade,
} from '@/ui/segments/workflows/elements/use-workflow-category-cascade';
import { buildWorkflowActivitySchema } from '@/ui/segments/workflows/elements/workflow-activity-schema';

import type { IWorkflowRun } from '@/api/entitycore/types/entities/workflow-run';
import type { IGridState } from '@/features/data-grid/core';
import type { TActivityValue } from '@/ui/segments/workflows/config';

/** Every Type a user can pick in the table, feature flags aside. */
const pickableWorkflows = Object.values(ActivityRegistry).flatMap((activity) =>
  (activity.browseWorkflows ?? activity.workflows)
    .filter((workflow) => !workflow.disabled)
    .map((workflow) => ({ activity: activity.value as TActivityValue, workflow }))
);

/** The workflow type listing one Type of the web app, or `null` when it isn't listed. */
const workflowTypeOf = (activity: TActivityValue, targetType: string) =>
  Object.entries(WorkflowRunTargets).find(
    ([, target]) => target.activity === activity && target.targetType === targetType
  )?.[0] ?? null;

describe('the workflow types of /entity/workflow-run', () => {
  it('lead each to a registered scan-config workflow', () => {
    for (const [workflowType, target] of Object.entries(WorkflowRunTargets)) {
      const workflow = getWorkflow({ activity: target.activity, targetType: target.targetType });
      expect(workflow, `no workflow for ${workflowType}`).not.toBeNull();
      expect(workflow?.isScanConfig, `${workflowType} is not scan-config`).toBe(true);
    }
  });

  it('cover every scan-config workflow a user can pick, once each', () => {
    const scanConfig = pickableWorkflows.filter(({ workflow }) => workflow.isScanConfig);

    expect(scanConfig.length).toBe(Object.keys(WorkflowRunTargets).length);
    for (const { activity, workflow } of scanConfig) {
      expect(
        workflowTypeOf(activity, workflow.targetType),
        `${activity} / ${workflow.targetType} has no workflow type`
      ).not.toBeNull();
    }
  });

  it('leave out the workflows entitycore does not list', () => {
    for (const { activity, workflow } of pickableWorkflows.filter(
      (w) => !w.workflow.isScanConfig
    )) {
      expect(workflowTypeOf(activity, workflow.targetType)).toBeNull();
    }
  });

  it('read a row as its Category and Type, and an unknown type as nothing', () => {
    expect(getWorkflowRunTarget(WorkflowType.SimulationCampaignCircuitRegion)).toEqual({
      activity: ActivityValues.Simulate,
      targetType: ExtendedEntitiesTypeDict.RegionCircuitSimulation,
    });
    expect(getWorkflowRunTarget('mesh_lod_generation__campaign')).toBeNull();
    expect(getWorkflowRunTarget(null)).toBeNull();
  });
});

describe('the Type filter options', () => {
  it('name every workflow type distinctly, with its Category', () => {
    const labels = Object.keys(WorkflowRunTargets).map(getWorkflowTypeLabel);

    expect(new Set(labels).size).toBe(labels.length);
    expect(getWorkflowTypeLabel(WorkflowType.MEModelBuildCampaign)).toBe('Build · Single neuron');
    expect(getWorkflowTypeLabel(WorkflowType.SimulationCampaignMEModel)).toMatch(/^Simulate · /);
  });

  it('keep a type the web app does not know under its raw name, last', () => {
    expect(getWorkflowTypeLabel('mesh_lod_generation__campaign')).toBe(
      'mesh_lod_generation__campaign'
    );
    const keys = Object.keys(WorkflowRunTargets).map(getWorkflowTypeSortKey);
    const unknown = getWorkflowTypeSortKey('mesh_lod_generation__campaign');
    expect(keys.every((key) => key < unknown)).toBe(true);
  });

  it('sort as the pickers do: by Category, then by workflow', () => {
    const sorted = sortBy(Object.keys(WorkflowRunTargets), getWorkflowTypeSortKey);
    const simulate = sorted
      .map(getWorkflowTypeLabel)
      .filter((label) => label.startsWith('Simulate · '));

    expect(sorted[0]).toBe(WorkflowType.IonChannelModelingCampaign);
    expect(simulate.at(0)).toBe('Simulate · Ion channel');
    expect(simulate.at(-1)).toBe('Simulate · Whole brain');
  });
});

describe('the Category filter', () => {
  it('sends nothing without a Category', () => {
    expect(withWorkflowCategoryFilter({ page: 1 })).toEqual({ page: 1 });
  });

  it('sends the types of the picked Category, never the Category itself', () => {
    expect(
      withWorkflowCategoryFilter({ page: 1, workflow_category: ActivityValues['Process Data'] })
    ).toEqual({
      page: 1,
      workflow_type__in: [
        WorkflowType.CircuitSimplificationCampaign,
        WorkflowType.SkeletonizationCampaign,
      ],
    });
  });

  it('keeps the types of the Category beside a picked Type of it', () => {
    const params = withWorkflowCategoryFilter({
      workflow_category: ActivityValues.Extract,
      workflow_type: WorkflowType.EFeatureExtractionCampaign,
    });

    expect(params.workflow_type).toBe(WorkflowType.EFeatureExtractionCampaign);
    expect(params.workflow_type__in).toContain(WorkflowType.EFeatureExtractionCampaign);
    expect(params).not.toHaveProperty('workflow_category');
  });

  it('lists nothing when the picked Type is of another Category', () => {
    const params = withWorkflowCategoryFilter({
      workflow_category: ActivityValues.Extract,
      workflow_type: WorkflowType.MEModelBuildCampaign,
    });

    expect(params.workflow_type).toBeUndefined();
    expect(params.workflow_type__in).toBeUndefined();
    expect(params.id).toBe('00000000-0000-0000-0000-000000000000');
  });

  it('lists nothing for a Category with no workflow types, such as a stale stored one', () => {
    const params = withWorkflowCategoryFilter({ page: 1, workflow_category: 'retired-activity' });

    expect(params.workflow_type__in).toBeUndefined();
    expect(params.id).toBe('00000000-0000-0000-0000-000000000000');
    expect(params.page).toBe(1);
  });
});

describe('the Category cascade on the grid', () => {
  const pick = (controller: GridController<IWorkflowRun>, columnId: string, text: string) =>
    controller.store.dispatch({
      type: GridActionType.SetFilter,
      columnId,
      entry: { columnId, operator: OperatorId.Eq, value: { kind: FilterValueKind.Text, text } },
    });

  it('drops the picked Type when a Category it is not in is picked', () => {
    const controller = new GridController<IWorkflowRun>({
      schema: buildWorkflowActivitySchema({
        workspace: { virtualLabId: 'vlab', projectId: 'proj' },
        categories: [],
      }),
      context: { dataType: 'workflow_run' },
      defaultPageSize: 30,
    });
    renderHook(() => useWorkflowCategoryCascade(controller));

    pick(controller, 'type', WorkflowType.MEModelBuildCampaign);
    pick(controller, 'category', ActivityValues.Build);
    expect(controller.store.getSnapshot().filters.type).toBeDefined();

    pick(controller, 'category', ActivityValues.Simulate);
    expect(controller.store.getSnapshot().filters.type).toBeUndefined();
    expect(controller.store.getSnapshot().filters.category).toBeDefined();
  });
});

describe('the Category cascade', () => {
  const state = (category?: string, type?: string) =>
    ({
      filters: {
        ...(category && {
          category: {
            columnId: 'category',
            operator: OperatorId.Eq,
            value: { kind: FilterValueKind.Text, text: category },
          },
        }),
        ...(type && {
          type: {
            columnId: 'type',
            operator: OperatorId.Eq,
            value: { kind: FilterValueKind.Text, text: type },
          },
        }),
      },
    }) as unknown as IGridState;

  it('clears a Type of another Category when a Category is picked', () => {
    expect(
      mustClearWorkflowType(null, state(ActivityValues.Simulate, WorkflowType.MEModelBuildCampaign))
    ).toBe(true);
    expect(
      mustClearWorkflowType(
        ActivityValues.Build,
        state(ActivityValues.Simulate, WorkflowType.MEModelBuildCampaign)
      )
    ).toBe(true);
  });

  it('keeps a Type of the picked Category', () => {
    expect(
      mustClearWorkflowType(null, state(ActivityValues.Build, WorkflowType.MEModelBuildCampaign))
    ).toBe(false);
  });

  it('leaves the Type alone when the Category did not change or was cleared', () => {
    // a Type picked in another Category is the user's own choice, not a cascade
    expect(
      mustClearWorkflowType(
        ActivityValues.Simulate,
        state(ActivityValues.Simulate, WorkflowType.MEModelBuildCampaign)
      )
    ).toBe(false);
    expect(
      mustClearWorkflowType(
        ActivityValues.Build,
        state(undefined, WorkflowType.MEModelBuildCampaign)
      )
    ).toBe(false);
  });
});
