import { beforeEach, describe, expect, it, vi } from 'vitest';

import { WorkflowType } from '@/api/entitycore/types/entities/workflow-run';
import { FilterValueKind, OperatorId } from '@/features/data-grid/core';
import { ActivityValues } from '@/ui/segments/workflows/config';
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

/** Answers with the types it was filtered by, as entitycore does. */
beforeEach(() => {
  getWorkflowRuns.mockReset();
  getWorkflowRuns.mockImplementation(async ({ filters }) => ({
    data: [],
    pagination: { page: 1, page_size: 0, total_items: 0 },
    facets: {
      workflow_type: (filters.workflow_type ? [filters.workflow_type] : ['a', 'b', 'c']).map(
        bucket
      ),
      created_by: [{ id: 'u', label: filters.workflow_type ? 'filtered' : 'all', count: 1 }],
    },
  }));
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

describe('the facets of the workflow-run listing', () => {
  it('asks once without a Type filter', async () => {
    await source.fetchFacets?.(query());
    expect(getWorkflowRuns).toHaveBeenCalledTimes(1);
  });

  it('counts the Type options without the Type filter, and the others with it', async () => {
    const facets = await source.fetchFacets?.(query(typeFilter));

    expect(getWorkflowRuns).toHaveBeenCalledTimes(2);
    expect(facets?.workflow_type.map((b) => b.label)).toEqual(['a', 'b', 'c']);
    expect(facets?.created_by.map((b) => b.label)).toEqual(['filtered']);
  });

  it('keeps the Category filter on the Type options', async () => {
    await source.fetchFacets?.(
      query({
        ...typeFilter,
        category: {
          columnId: 'category',
          operator: OperatorId.Eq,
          value: { kind: FilterValueKind.Text, text: ActivityValues.Build },
        },
      })
    );

    const sent = getWorkflowRuns.mock.calls.map(([args]) => args.filters);
    // with the Type filter: the picked type; without it: every Build type
    expect(sent.map((f) => f.workflow_type)).toContain(WorkflowType.MEModelBuildCampaign);
    expect(sent.find((f) => f.workflow_type__in)?.workflow_type__in).toContain(
      WorkflowType.IonChannelModelingCampaign
    );
  });
});
