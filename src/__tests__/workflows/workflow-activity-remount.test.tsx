import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, waitFor } from '@testing-library/react';
import { Activity } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { getWorkflowRuns } from '@/api/entitycore/queries/workflow/workflow-run';
import { WorkflowActivity } from '@/ui/segments/workflows/elements/workflow-activity';
import { keyBuilder } from '@/ui/use-query-keys/workspace';

const rendered = vi.hoisted(() => vi.fn());

vi.mock('@/features/feature-flags', () => ({ useFlags: () => ({}) }));
vi.mock('@/ui/hooks/use-workspace', () => ({
  useWorkspace: () => ({ virtualLabId: 'vlab', projectId: 'proj' }),
}));
vi.mock('@/features/data-grid/renderers/aggrid/ag-grid-renderer-lazy', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('@/features/data-grid/renderers/aggrid/ag-grid-renderer-lazy')
    >();
  return {
    ...actual,
    AgGridRenderer: (props: Parameters<typeof actual.AgGridRenderer>[0]) => {
      rendered({
        ids: (props.rows as Array<{ id: string }>).map((r) => r.id),
        loading: props.loading,
      });
      return <actual.AgGridRenderer {...props} />;
    },
  };
});
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock('@bprogress/next', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/api/entitycore/queries/workflow/workflow-run', () => ({
  getWorkflowRuns: vi.fn(async (args: { withFacets?: boolean }) => {
    return {
      data: args.withFacets
        ? []
        : [
            {
              id: 'run-1',
              name: 'run',
              type: 'task_config',
              workflow_type: 'memodel_build__campaign',
              task_config_type: 'memodel_build__campaign',
              execution_status_counts: { done: 1 },
            },
          ],
      pagination: { page: 1, page_size: 30, total_items: 1 },
      facets: { workflow_type: [], created_by: [] },
    };
  }),
}));

describe('the workflows table, left and opened again', () => {
  it('lists the runs again', async () => {
    const client = new QueryClient();
    const table = () =>
      render(
        <QueryClientProvider client={client}>
          <WorkflowActivity />
        </QueryClientProvider>
      );

    const first = table();
    await waitFor(() =>
      expect(rendered).toHaveBeenLastCalledWith(expect.objectContaining({ ids: ['run-1'] }))
    );
    first.unmount();

    rendered.mockClear();
    await act(async () => {
      table();
    });
    await waitFor(() =>
      expect(rendered).toHaveBeenLastCalledWith(
        expect.objectContaining({ ids: ['run-1'], loading: false })
      )
    );
  });

  it('lists the runs again when the router hid it and shows it again', async () => {
    const client = new QueryClient();
    const table = (mode: 'visible' | 'hidden') => (
      <QueryClientProvider client={client}>
        <Activity mode={mode}>
          <WorkflowActivity />
        </Activity>
      </QueryClientProvider>
    );

    const { container, rerender } = render(table('visible'));
    await waitFor(() => expect(container.textContent).toContain('run'));

    await act(async () => rerender(table('hidden')));
    await act(async () => rerender(table('visible')));

    await waitFor(() => expect(container.textContent).not.toContain('No entities to show'));
    await waitFor(() => expect(container.querySelector('.ag-row')).not.toBeNull());
  });

  it('fetches the runs again when shown after a listing invalidation, within the stale time', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000 } } });
    const rowRequests = () =>
      vi.mocked(getWorkflowRuns).mock.calls.filter(([args]) => !args.withFacets).length;
    const table = (mode: 'visible' | 'hidden') => (
      <QueryClientProvider client={client}>
        <Activity mode={mode}>
          <WorkflowActivity />
        </Activity>
      </QueryClientProvider>
    );

    const { rerender } = render(table('visible'));
    await waitFor(() => expect(rowRequests()).toBeGreaterThan(0));
    const before = rowRequests();

    await act(async () => rerender(table('hidden')));
    await act(async () => rerender(table('visible')));
    expect(rowRequests()).toBe(before);

    await act(async () => rerender(table('hidden')));
    await act(async () => {
      await client.invalidateQueries({ queryKey: keyBuilder.workflowActivities() });
    });
    await act(async () => rerender(table('visible')));
    await waitFor(() => expect(rowRequests()).toBe(before + 1));
  });
});
