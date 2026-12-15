import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { WorkflowActivity } from '@/ui/segments/workflows/elements/workflow-activity';

const requested = vi.hoisted(() => vi.fn());

vi.mock('@/features/feature-flags', () => ({ useFlags: () => ({}) }));
vi.mock('@/ui/hooks/use-workspace', () => ({
  useWorkspace: () => ({ virtualLabId: 'vlab', projectId: 'proj' }),
}));
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock('@bprogress/next', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/api/entitycore/queries/workflow/workflow-run', () => ({
  getWorkflowRuns: vi.fn(async (args: { withFacets?: boolean; filters?: object }) => {
    requested(JSON.stringify({ facets: Boolean(args.withFacets), filters: args.filters }));
    return {
      data: [],
      pagination: { page: 1, page_size: 30, total_items: 0 },
      facets: { workflow_type: [], created_by: [] },
    };
  }),
}));

describe('the workflows table’s requests', () => {
  it('asks once for the rows and once for the facets, with no request per row', async () => {
    await act(async () => {
      render(
        <QueryClientProvider client={new QueryClient()}>
          <WorkflowActivity />
        </QueryClientProvider>
      );
    });
    await act(async () => new Promise((r) => setTimeout(r, 200)));

    expect(requested.mock.calls.map(([call]) => JSON.parse(call).facets)).toEqual([false, true]);
  });
});
