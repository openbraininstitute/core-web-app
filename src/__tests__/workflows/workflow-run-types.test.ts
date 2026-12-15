import sortBy from 'es-toolkit/compat/sortBy';
import { describe, expect, it } from 'vitest';

import { WorkflowType } from '@/api/entitycore/types/entities/workflow-run';
import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import {
  ActivityRegistry,
  ActivityValues,
  getWorkflow,
  getWorkflowRunTarget,
  getWorkflowType,
  getWorkflowTypeLabel,
  getWorkflowTypeSortKey,
  WorkflowRunTargets,
  withWorkflowCategoryFilter,
} from '@/ui/segments/workflows/config';

import type { TActivityValue } from '@/ui/segments/workflows/config';

/** Every Type a user can pick in the table, feature flags aside. */
const pickableWorkflows = Object.values(ActivityRegistry).flatMap((activity) =>
  (activity.browseWorkflows ?? activity.workflows)
    .filter((workflow) => !workflow.disabled)
    .map((workflow) => ({ activity: activity.value as TActivityValue, workflow }))
);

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
        getWorkflowType({ activity, targetType: workflow.targetType }),
        `${activity} / ${workflow.targetType} has no workflow type`
      ).not.toBeNull();
    }
  });

  it('leave out the workflows entitycore does not list', () => {
    for (const { activity, workflow } of pickableWorkflows.filter(
      (w) => !w.workflow.isScanConfig
    )) {
      expect(getWorkflowType({ activity, targetType: workflow.targetType })).toBeNull();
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

  it('sends the types of the picked categories, never the category itself', () => {
    expect(
      withWorkflowCategoryFilter({
        page: 1,
        workflow_category__in: [ActivityValues['Process Data']],
      })
    ).toEqual({
      page: 1,
      workflow_type__in: [
        WorkflowType.CircuitSimplificationCampaign,
        WorkflowType.SkeletonizationCampaign,
      ],
    });
  });

  it('keeps only the picked types of the picked categories', () => {
    expect(
      withWorkflowCategoryFilter({
        workflow_category__in: [ActivityValues.Extract],
        workflow_type__in: [
          WorkflowType.EFeatureExtractionCampaign,
          WorkflowType.MEModelBuildCampaign,
        ],
      })
    ).toEqual({ workflow_type__in: [WorkflowType.EFeatureExtractionCampaign] });
  });

  it('lists nothing when no picked type is in the picked categories', () => {
    const params = withWorkflowCategoryFilter({
      workflow_category__in: [ActivityValues.Extract],
      workflow_type__in: [WorkflowType.MEModelBuildCampaign],
    });

    expect(params.workflow_type__in).toBeUndefined();
    expect(params.id).toBe('00000000-0000-0000-0000-000000000000');
  });
});
