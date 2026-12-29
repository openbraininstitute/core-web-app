import { beforeEach, describe, expect, it, vi } from 'vitest';

import { WorkflowType } from '@/api/entitycore/types/entities/workflow-run';
import { FilterValueKind, OperatorId } from '@/features/data-grid/core';
import { ActivityValues } from '@/ui/segments/workflows/config';
import { NO_RUN_ID } from '@/ui/segments/workflows/config/constants';
import { buildWorkflowActivitySchema } from '@/ui/segments/workflows/elements/workflow-activity-schema';
import { createWorkflowRunDataSource } from '@/ui/segments/workflows/elements/workflow-run-data-source';

import type { IGridQuery } from '@/features/data-grid/core';

const getWorkflowRuns = vi.hoisted(() => vi.fn());
vi.mock('@/api/entitycore/queries/workflow/workflow-run', () => ({ getWorkflowRuns }));

const context = { virtualLabId: 'vlab', projectId: 'proj' };
const schema = buildWorkflowActivitySchema({
  workspace: context,
  categories: [{ value: ActivityValues.Build, label: 'Build' }],
});
const source = createWorkflowRunDataSource({ schema, context });

const bucket = (label: string) => ({ id: label, label, count: 1, type: 'workflow_type' });

const unknownType = 'not_a_web_app_workflow';
const everyType = [
  WorkflowType.MEModelBuildCampaign,
  WorkflowType.IonChannelModelingCampaign,
  WorkflowType.SimulationCampaignMEModel,
  unknownType,
];

/** Answers as entitycore #800 does: every filter narrows every facet, but `facet_exclude`. */
beforeEach(() => {
  getWorkflowRuns.mockReset();
  getWorkflowRuns.mockImplementation(async ({ filters }) => {
    const excluded: string[] = filters.facet_exclude ?? [];
    const types = everyType.filter(
      (t) =>
        filters.id === undefined &&
        (!filters.workflow_type__in || filters.workflow_type__in.includes(t)) &&
        (!filters.workflow_type ||
          excluded.includes('workflow_type') ||
          filters.workflow_type === t)
    );
    return {
      data: [],
      pagination: { page: 1, page_size: 0, total_items: 0 },
      facets: {
        workflow_type: types.map(bucket),
        created_by: [{ id: 'u', label: filters.workflow_type ? 'filtered' : 'all', count: 1 }],
      },
    };
  });
});

const query = (filters: IGridQuery['filters'] = {}): IGridQuery => ({
  page: 1,
  pageSize: 30,
  sort: [],
  filters,
});

const typeFilter = {
  type: {
    columnId: 'type',
    operator: OperatorId.Eq,
    value: { kind: FilterValueKind.Text, text: WorkflowType.MEModelBuildCampaign },
  },
};

const categoryFilter = (category: string) => ({
  category: {
    columnId: 'category',
    operator: OperatorId.Eq,
    value: { kind: FilterValueKind.Text, text: category },
  },
});
const buildCategory = categoryFilter(ActivityValues.Build);
const buildTypes = [WorkflowType.MEModelBuildCampaign, WorkflowType.IonChannelModelingCampaign];
const sentFilters = () => getWorkflowRuns.mock.calls[0][0].filters;
const typeLabels = async (filters: IGridQuery['filters']) =>
  (await source.fetchFacets?.(query(filters)))?.workflow_type.map((b) => b.label);

describe('the facets of the workflow-run listing', () => {
  it('asks once, with the Type filter, which only the Type facet leaves out', async () => {
    const facets = await source.fetchFacets?.(query(typeFilter));

    expect(getWorkflowRuns).toHaveBeenCalledTimes(1);
    expect(sentFilters().workflow_type).toBe(WorkflowType.MEModelBuildCampaign);
    expect(sentFilters().facet_exclude).toEqual(['workflow_type']);
    expect(facets?.workflow_type.map((b) => b.label)).toEqual(everyType);
    expect(facets?.created_by.map((b) => b.label)).toEqual(['filtered']);
  });

  it('never leaves the Category out, so the Type options keep to it', async () => {
    expect(await typeLabels(buildCategory)).toEqual(buildTypes);
    expect(sentFilters().facet_exclude).toBeUndefined();
  });

  it('keeps the Type options to the Category once a Type of it is picked', async () => {
    expect(await typeLabels({ ...buildCategory, ...typeFilter })).toEqual(buildTypes);
    expect(sentFilters().workflow_type__in).toEqual(expect.arrayContaining(buildTypes));
    expect(sentFilters().facet_exclude).toEqual(['workflow_type']);
  });

  it('lists every type, also unknown ones, without a Category', async () => {
    expect(await typeLabels({})).toEqual(everyType);
  });

  it('asks for no run, and lists no type, for a Category with no workflow types', async () => {
    expect(await typeLabels(categoryFilter('not-a-category'))).toEqual([]);
    expect(sentFilters().id).toBe(NO_RUN_ID);
  });

  it('asks for no run, and leaves nothing out, for a Type of another Category', async () => {
    expect(await typeLabels({ ...categoryFilter(ActivityValues.Simulate), ...typeFilter })).toEqual(
      []
    );
    expect(sentFilters().id).toBe(NO_RUN_ID);
    expect(sentFilters()).not.toHaveProperty('facet_exclude');
  });

  it('leaves a Created by pick out of its own facet, beside the Type', async () => {
    await typeLabels({
      ...typeFilter,
      createdBy: {
        columnId: 'createdBy',
        operator: OperatorId.In,
        value: { kind: FilterValueKind.Set, values: ['Gil Barrios'] },
      },
    });

    expect(sentFilters().facet_exclude).toEqual(
      expect.arrayContaining(['workflow_type', 'created_by__pref_label__in'])
    );
  });

  it('never sends facet_exclude on the rows request', async () => {
    await source.fetch(query(typeFilter));

    expect(sentFilters()).not.toHaveProperty('facet_exclude');
  });
});
