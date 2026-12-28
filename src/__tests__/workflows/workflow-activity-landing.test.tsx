import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ActivityValues } from '@/ui/segments/workflows/config';
import { WorkflowActivity } from '@/ui/segments/workflows/elements/workflow-activity';
import { keyBuilder } from '@/ui/use-query-keys/workspace';

import type { ReactNode } from 'react';
import type { IWorkflowActivitySchemaArgs } from '@/ui/segments/workflows/elements/workflow-activity-schema';

const listed = vi.hoisted(() => vi.fn());
const schemaArgs = vi.hoisted(() => vi.fn());

vi.mock('@/features/feature-flags', () => ({ useFlags: () => ({}) }));
vi.mock('@/ui/segments/workflows/elements/workflow-details-editor', () => ({
  WorkflowDetailsEditor: ({ children }: { children: ReactNode }) => children,
}));
vi.mock('@/ui/hooks/use-workspace', () => ({
  useWorkspace: () => ({ virtualLabId: 'vlab', projectId: 'proj' }),
}));
vi.mock('@/features/data-grid/renderers/aggrid/ag-grid-renderer-lazy', () => ({
  AgGridRenderer: () => null,
}));
vi.mock('@/features/data-grid/react', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  DataGrid: ({
    toolbarSlots,
    params,
    queryKey,
  }: {
    toolbarSlots: Record<string, ReactNode>;
    params: Record<string, unknown>;
    queryKey: ReadonlyArray<unknown>;
  }) => {
    listed(params, Object.keys(toolbarSlots), queryKey);
    return <div data-testid="grid" />;
  },
}));
vi.mock('@/ui/segments/workflows/elements/workflow-activity-schema', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('@/ui/segments/workflows/elements/workflow-activity-schema')
    >();
  return {
    ...actual,
    buildWorkflowActivitySchema: (args: IWorkflowActivitySchemaArgs) => {
      schemaArgs(args);
      return actual.buildWorkflowActivitySchema(args);
    },
  };
});
vi.mock('@/api/entitycore/queries/workflow/workflow-run', () => ({
  getWorkflowRuns: vi.fn(async () => ({ data: [], pagination: { total_items: 0 } })),
}));

function table() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <WorkflowActivity />
    </QueryClientProvider>
  );
}

describe('the workflows table’s listing', () => {
  it('lists the runs of every type of the project, with no selector over the table', () => {
    table();

    expect(listed).toHaveBeenLastCalledWith(
      { authorized_project_id: 'proj', authorized_public: false },
      ['search'],
      keyBuilder.workflowActivity({ virtualLabId: 'vlab', projectId: 'proj' })
    );
    expect(screen.queryByTestId('workflow-category-filter')).toBeNull();
  });

  it('offers only the categories the feature flags allow', () => {
    table();

    const { categories } = schemaArgs.mock.lastCall?.[0] as IWorkflowActivitySchemaArgs;
    const values = categories.map((c) => c.value);
    expect(values).toContain(ActivityValues.Build);
    expect(values).toContain(ActivityValues.Simulate);
    // Validate needs its feature flag
    expect(values).not.toContain(ActivityValues.Validate);
  });
});
