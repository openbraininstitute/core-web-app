import { describe, expect, it } from 'vitest';

import { WorkflowType } from '@/api/entitycore/types/entities/workflow-run';
import { serializeQuery } from '@/features/data-grid/bindings/entitycore/query-serializer';
import {
  ColumnPin,
  defaultHiddenColumnIds,
  essentialColumnIds,
  FilterValueKind,
  OperatorId,
  resolveFilterPanelGroups,
  SortDirection,
} from '@/features/data-grid/core';
import { ActivityValues } from '@/ui/segments/workflows/config';
import { buildWorkflowActivityCellRenderers } from '@/ui/segments/workflows/elements/workflow-activity-cells';
import { buildWorkflowActivitySchema } from '@/ui/segments/workflows/elements/workflow-activity-schema';
import { serializeWorkflowRunQuery } from '@/ui/segments/workflows/elements/workflow-run-data-source';

import type { IWorkflowRun } from '@/api/entitycore/types/entities/workflow-run';
import type { IGridQuery, TFilterValue } from '@/features/data-grid/core';

/**
 * `/entity/workflow-run` orders on exactly these (`ordering_model_fields` of its filter).
 * Entitycore 422s on anything else, so a sortable column outside this set breaks the listing.
 */
const WORKFLOW_RUN_ORDERING_FIELDS = ['creation_date', 'update_date', 'name'];

const schema = buildWorkflowActivitySchema({
  workspace: { virtualLabId: 'vlab', projectId: 'proj' },
  categories: [
    { value: ActivityValues.Build, label: 'Build' },
    { value: ActivityValues.Simulate, label: 'Simulate' },
  ],
});

const CTX = { dataType: 'workflow_run' };

function query(over: Partial<IGridQuery> = {}): IGridQuery {
  return { page: 1, pageSize: 20, sort: [], filters: {}, ...over };
}

function withFilter(columnId: string, operator: string, value: TFilterValue) {
  return serializeQuery(query({ filters: { [columnId]: { columnId, operator, value } } }), schema);
}

function withAdvancedFilter(filterId: string, operator: string, value: TFilterValue) {
  const key = `adv:record:${filterId}`;
  return serializeQuery(query({ filters: { [key]: { columnId: key, operator, value } } }), schema);
}

describe('workflow-activity schema — sort safety', () => {
  it('only sorts on fields /entity/workflow-run accepts, so the listing cannot 422', () => {
    const sortFields = schema.columns
      .filter((c) => c.sortable)
      .flatMap((c) => {
        const sf = c.sortField ?? c.field ?? c.id;
        return Array.isArray(sf) ? sf : [sf];
      });

    expect(sortFields).not.toHaveLength(0);
    for (const field of sortFields) {
      expect(WORKFLOW_RUN_ORDERING_FIELDS).toContain(field);
    }
  });

  it('leaves Created by unsortable — /entity/workflow-run does not order on it', () => {
    expect(schema.columns.find((c) => c.id === 'createdBy')?.sortable).toBeFalsy();
  });

  it('serializes the default sort as newest first', () => {
    expect(serializeQuery(query({ sort: schema.defaultSort ?? [] }), schema).order_by).toEqual([
      '-creation_date',
    ]);
  });

  it('serializes an ascending name sort as +name', () => {
    const sort = [{ columnId: 'name', direction: SortDirection.Asc }];
    expect(serializeQuery(query({ sort }), schema).order_by).toEqual(['+name']);
  });
});

describe('workflow-activity schema — filter wire params', () => {
  it('name filters through name__ilike / name__in / name', () => {
    expect(
      withFilter('name', OperatorId.Ilike, { kind: FilterValueKind.Text, text: 'scan' })
    ).toMatchObject({ name__ilike: '%scan%' });
    expect(
      withFilter('name', OperatorId.In, { kind: FilterValueKind.Set, values: ['a', 'b'] })
    ).toMatchObject({ name__in: ['a', 'b'] });
    expect(
      withFilter('name', OperatorId.Eq, { kind: FilterValueKind.Text, text: 'exact' })
    ).toMatchObject({ name: 'exact' });
  });

  it('created by filters through created_by__pref_label__in / __ilike', () => {
    expect(
      withFilter('createdBy', OperatorId.In, { kind: FilterValueKind.Set, values: ['Jane Doe'] })
    ).toMatchObject({ created_by__pref_label__in: ['Jane Doe'] });
    expect(
      withFilter('createdBy', OperatorId.Ilike, { kind: FilterValueKind.Text, text: 'jane' })
    ).toMatchObject({ created_by__pref_label__ilike: '%jane%' });
  });

  it('the id advanced filter emits id__in', () => {
    expect(
      withAdvancedFilter('id', OperatorId.In, {
        kind: FilterValueKind.Set,
        values: ['11111111-1111-1111-1111-111111111111'],
      })
    ).toMatchObject({ id__in: ['11111111-1111-1111-1111-111111111111'] });
  });

  it('the lifecycle column emits lifecycle_status__in with wire values', () => {
    // keyed by COLUMN id, whichever surface the editor was opened from
    expect(
      withFilter('lifecycleStatus', OperatorId.In, {
        kind: FilterValueKind.Set,
        values: ['draft', 'active'],
      })
    ).toMatchObject({ lifecycle_status__in: ['draft', 'active'] });
  });

  it('offers exactly the three lifecycle statuses entitycore defines', () => {
    const options = schema.columns.find((c) => c.id === 'lifecycleStatus')?.filter?.options;
    expect(options?.kind).toBe('static');
    expect(options?.kind === 'static' ? options.items.map((i) => i.id) : []).toEqual([
      'draft',
      'active',
      'disqualified',
    ]);
  });

  it('maps free-text search onto ilike_search when the entity is ilike-searchable', () => {
    expect(
      serializeQuery(query({ freeTextSearch: 'scan' }), schema, { searchMode: 'ilike' })
    ).toMatchObject({ ilike_search: '*scan*' });
  });

  it('leaves the display-only columns without a filter', () => {
    for (const id of ['creationDate', 'status', 'actions']) {
      expect(schema.columns.find((c) => c.id === id)?.filter).toBeUndefined();
    }
  });

  it('filters one Type through workflow_type, picked from the workflow_type facet', () => {
    expect(schema.columns.find((c) => c.id === 'type')?.filter?.operators).toEqual([OperatorId.Eq]);
    expect(
      withFilter('type', OperatorId.Eq, {
        kind: FilterValueKind.Text,
        text: WorkflowType.MEModelBuildCampaign,
      })
    ).toMatchObject({ workflow_type: WorkflowType.MEModelBuildCampaign });

    const options = schema.columns.find((c) => c.id === 'type')?.filter?.options;
    expect(options?.kind === 'facets' && options.pickExact).toBe(true);
    expect(
      options?.kind === 'facets' ? options.formatLabel?.(WorkflowType.MEModelBuildCampaign) : null
    ).toBe('Build · Single neuron');
  });

  it('offers the categories it is given, one at a time, and sends them as workflow types', () => {
    const category = schema.columns.find((c) => c.id === 'category')?.filter;
    expect(category?.operators).toEqual([OperatorId.Eq]);
    expect(category?.options?.kind === 'static' ? category.options.items : []).toEqual([
      { id: ActivityValues.Build, label: 'Build' },
      { id: ActivityValues.Simulate, label: 'Simulate' },
    ]);

    const params = serializeWorkflowRunQuery(
      query({
        filters: {
          category: {
            columnId: 'category',
            operator: OperatorId.Eq,
            value: { kind: FilterValueKind.Text, text: ActivityValues.Simulate },
          },
        },
      }),
      schema
    );
    expect(params).not.toHaveProperty('workflow_category');
    expect(params.workflow_type__in).toContain(WorkflowType.SimulationCampaignCircuitSmall);
    expect(params.workflow_type__in).not.toContain(WorkflowType.MEModelBuildCampaign);
  });

  it('cannot sort on Category or Type — entitycore does not order on them', () => {
    for (const id of ['category', 'type']) {
      expect(schema.columns.find((c) => c.id === id)?.sortable).toBeFalsy();
    }
  });
});

describe('workflow-activity schema — the lifecycle-status column', () => {
  const lifecycle = () => schema.columns.find((c) => c.id === 'lifecycleStatus');

  it('is auxiliary: off by default, offered by the column chooser', () => {
    expect(lifecycle()?.auxiliary).toBe(true);
    expect(defaultHiddenColumnIds(schema, CTX)).toContain('lifecycleStatus');
  });

  it('is not sortable — no endpoint orders on lifecycle_status', () => {
    expect(lifecycle()?.sortable).toBe(false);
  });

  it('is NOT also declared as an advanced filter', () => {
    // a backend field is represented exactly once; the panel derives the rest
    const declared = schema.advancedFilters?.flatMap((g) => g.filters).map((f) => f.id) ?? [];
    expect(declared).toEqual(['id']);
  });

  it('sits in the panel while hidden, and leaves it once the column is shown', () => {
    const panelIds = (hidden: string[]) =>
      resolveFilterPanelGroups(schema, CTX, hidden).flatMap((g) => g.filters.map((f) => f.key));

    expect(panelIds(['lifecycleStatus'])).toContain('lifecycleStatus');
    expect(panelIds([])).not.toContain('lifecycleStatus');
  });
});

describe('workflow-activity schema — the actions column', () => {
  const actions = () => schema.columns.find((c) => c.id === 'actions');

  it('is named, so the header and the column chooser both read "Actions"', () => {
    expect(actions()?.header).toBe('Actions');
  });

  it('is the last column, frozen to the right edge', () => {
    expect(schema.columns.at(-1)?.id).toBe('actions');
    expect(actions()?.pinned).toBe(ColumnPin.Right);
  });

  it('cannot be moved or resized, and survives a bulk deselect', () => {
    expect(actions()?.movable).toBe(false);
    expect(actions()?.width?.resizable).toBe(false);
    // `essential`, so "Select all" cannot strip it, but its own checkbox still works
    expect(essentialColumnIds(schema.columns)).toContain('actions');
    expect(actions()?.alwaysVisible).toBeUndefined();
  });

  it('carries no sort or filter, so it never reaches the query', () => {
    expect(actions()?.sortable).toBeFalsy();
    expect(serializeQuery(query(), schema).order_by).toBeUndefined();
  });

  it('needs no params: each row names its own workflow', () => {
    expect(actions()?.cellRendererParams).toBeUndefined();
  });
});

describe('workflow-activity schema — renderer coverage', () => {
  it('registers every cellRenderer key the schema names', () => {
    // an unregistered key silently falls back to printing the raw value, so a badge
    // column renders as bare text instead
    const registry = buildWorkflowActivityCellRenderers();
    const named = schema.columns
      .map((c) => c.cellRenderer)
      .filter((key): key is string => Boolean(key));

    expect(named.length).toBeGreaterThan(0);
    for (const key of named) {
      expect(registry.has(key), `no renderer registered for "${key}"`).toBe(true);
    }
  });
});

describe('workflow-activity schema — the Category and Type cells', () => {
  function labels(workflowType: string) {
    const row = { workflow_type: workflowType } as IWorkflowRun;
    const value = (id: string) => schema.columns.find((c) => c.id === id)?.getValue?.(row);
    return { category: value('category'), type: value('type') };
  }

  it("reads each row's workflow type as the pickers name it", () => {
    expect(labels(WorkflowType.SimulationCampaignIonChannelModel)).toEqual({
      category: 'Simulate',
      type: 'Ion channel',
    });
    expect(labels(WorkflowType.SkeletonizationCampaign).category).toBe('Process data');
  });

  it('shows a placeholder for a type the web app does not know', () => {
    expect(labels('aind_ephys_preprocessing__campaign')).toEqual({ category: '-', type: '-' });
  });
});

describe('workflow-activity schema — the Status cell', () => {
  const status = schema.columns.find((c) => c.id === 'status');
  const value = (counts: Record<string, number>) =>
    status?.getValue?.({ execution_status_counts: counts } as IWorkflowRun);

  it('changes value whenever a count changes, so the badge re-renders', () => {
    expect(value({ running: 1, done: 2 })).not.toBe(value({ running: 0, done: 3 }));
  });

  it('does not depend on the order of the keys', () => {
    expect(value({ running: 1, done: 2 })).toBe(value({ done: 2, running: 1 }));
  });
});
