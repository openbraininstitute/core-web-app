import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { createElement } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { getWorkflowRuns } from '@/api/entitycore/queries/workflow/workflow-run';
import {
  activeWorkflowRunIds,
  isActiveWorkflowRun,
  useWorkflowRunStatusRefresh,
  withFreshStatusCounts,
} from '@/ui/segments/workflows/elements/use-workflow-run-status-refresh';
import { keyBuilder } from '@/ui/use-query-keys/workspace';

import type { ReactNode } from 'react';
import type { IWorkflowRun } from '@/api/entitycore/types/entities/workflow-run';

vi.mock('@/api/entitycore/queries/workflow/workflow-run', () => ({ getWorkflowRuns: vi.fn() }));

const run = (id: string, counts: IWorkflowRun['execution_status_counts']) =>
  ({ id, execution_status_counts: counts }) as IWorkflowRun;

describe('the status refresh of the workflow runs', () => {
  it('follows the runs with a pending or running child only', () => {
    expect(isActiveWorkflowRun(run('a', { running: 1, done: 2 }))).toBe(true);
    expect(isActiveWorkflowRun(run('b', { pending: 1 }))).toBe(true);
    expect(isActiveWorkflowRun(run('c', { done: 2, error: 1 }))).toBe(false);
    expect(isActiveWorkflowRun(run('d', {}))).toBe(false);
  });

  it('collects the active ids of every cached page once, and ignores the facets', () => {
    const pages = [
      { rows: [run('a', { running: 1 }), run('b', { done: 1 })], total: 2 },
      { rows: [run('a', { running: 1 }), run('c', { pending: 2 })], total: 2 },
      { created_by: [] },
      undefined,
    ];

    expect(activeWorkflowRunIds(pages)).toEqual(['a', 'c']);
  });

  it('writes the fresh counts into the rows, and keeps the other rows and pages as they are', () => {
    const other = run('b', { done: 1 });
    const page = { rows: [run('a', { running: 1 }), other], total: 2 };
    const fresh = new Map([['a', { done: 1 }]]);

    const next = withFreshStatusCounts(page, fresh) as typeof page;

    expect(next.rows[0].execution_status_counts).toEqual({ done: 1 });
    expect(next.rows[1]).toBe(other);
    expect(next.total).toBe(2);
    expect(withFreshStatusCounts(page, new Map())).toBe(page);
    const facets = { created_by: [] };
    expect(withFreshStatusCounts(facets, fresh)).toBe(facets);
  });
});

describe('useWorkflowRunStatusRefresh', () => {
  it('asks only about the runs of the pages on screen, not of other cached filters', async () => {
    const queryKey = ['workflow-runs-test'];
    const client = new QueryClient();
    client.setQueryData([...queryKey, 'on-screen'], {
      rows: [run('shown', { running: 1 })],
      total: 1,
    });
    client.setQueryData([...queryKey, 'other-filter'], {
      rows: [run('hidden', { running: 1 })],
      total: 1,
    });
    vi.mocked(getWorkflowRuns).mockResolvedValue({ data: [] } as never);
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, children);

    renderHook(
      () => {
        // the grid's own query keeps the page on screen
        useQuery({
          queryKey: [...queryKey, 'on-screen'],
          queryFn: () => new Promise(() => {}),
          staleTime: Number.POSITIVE_INFINITY,
        });
        useWorkflowRunStatusRefresh({ queryKey, context: { virtualLabId: 'v', projectId: 'p' } });
      },
      { wrapper }
    );

    await waitFor(() => expect(getWorkflowRuns).toHaveBeenCalled());
    expect(vi.mocked(getWorkflowRuns).mock.calls[0][0].filters).toMatchObject({
      id__in: ['shown'],
    });
  });

  it('leaves a cached page untouched when its counts did not change', async () => {
    const queryKey = ['workflow-runs-unchanged'];
    const client = new QueryClient();
    const unchanged = { rows: [run('same', { running: 1 })], total: 1 };
    const changed = { rows: [run('moved', { running: 1 })], total: 1 };
    // an old timestamp, so any write shows
    client.setQueryData([...queryKey, 'unchanged'], unchanged, { updatedAt: 1 });
    client.setQueryData([...queryKey, 'changed'], changed);
    vi.mocked(getWorkflowRuns).mockResolvedValue({
      data: [run('same', { running: 1 }), run('moved', { done: 1 })],
    } as never);
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, children);

    renderHook(
      () => {
        const onScreen = {
          queryFn: () => new Promise(() => {}),
          staleTime: Number.POSITIVE_INFINITY,
        };
        useQuery({ queryKey: [...queryKey, 'unchanged'], ...onScreen });
        useQuery({ queryKey: [...queryKey, 'changed'], ...onScreen });
        useWorkflowRunStatusRefresh({ queryKey, context: { virtualLabId: 'v', projectId: 'p' } });
      },
      { wrapper }
    );

    await waitFor(() =>
      expect(client.getQueryData<typeof changed>([...queryKey, 'changed'])?.rows[0]).toMatchObject({
        execution_status_counts: { done: 1 },
      })
    );
    expect(client.getQueryData([...queryKey, 'unchanged'])).toBe(unchanged);
    expect(client.getQueryState([...queryKey, 'unchanged'])?.dataUpdatedAt).toBe(1);
  });

  it('leaves a page that is not on screen as it is, so its pending refetch still runs', async () => {
    const queryKey = ['workflow-runs-hidden'];
    const client = new QueryClient();
    const hidden = { rows: [run('shared', { running: 1 })], total: 1 };
    client.setQueryData([...queryKey, 'on-screen'], {
      rows: [run('shared', { running: 1 })],
      total: 1,
    });
    client.setQueryData([...queryKey, 'hidden'], hidden, { updatedAt: 1 });
    await client.invalidateQueries({ queryKey: [...queryKey, 'hidden'] });
    vi.mocked(getWorkflowRuns).mockResolvedValue({ data: [run('shared', { done: 1 })] } as never);
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, children);

    renderHook(
      () => {
        useQuery({
          queryKey: [...queryKey, 'on-screen'],
          queryFn: () => new Promise(() => {}),
          staleTime: Number.POSITIVE_INFINITY,
        });
        useWorkflowRunStatusRefresh({ queryKey, context: { virtualLabId: 'v', projectId: 'p' } });
      },
      { wrapper }
    );

    await waitFor(() =>
      expect(client.getQueryData<typeof hidden>([...queryKey, 'on-screen'])?.rows[0]).toMatchObject(
        { execution_status_counts: { done: 1 } }
      )
    );
    expect(client.getQueryState([...queryKey, 'hidden'])).toMatchObject({
      isInvalidated: true,
      dataUpdatedAt: 1,
    });
    expect(client.getQueryData([...queryKey, 'hidden'])).toBe(hidden);
  });

  it('keeps a page refetched while the refresh was in flight, so older counts do not overwrite it', async () => {
    const queryKey = ['workflow-runs-late'];
    const client = new QueryClient();
    client.setQueryData([...queryKey, 'on-screen'], {
      rows: [run('a', { running: 1 })],
      total: 1,
    });
    const refetched = { rows: [run('a', { done: 2, running: 1 })], total: 1 };
    let answer: (value: unknown) => void = () => {};
    vi.mocked(getWorkflowRuns).mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }) as never
    );
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, children);

    renderHook(
      () => {
        useQuery({
          queryKey: [...queryKey, 'on-screen'],
          queryFn: () => new Promise(() => {}),
          staleTime: Number.POSITIVE_INFINITY,
        });
        useWorkflowRunStatusRefresh({ queryKey, context: { virtualLabId: 'v', projectId: 'p' } });
      },
      { wrapper }
    );

    await waitFor(() => expect(getWorkflowRuns).toHaveBeenCalled());
    client.setQueryData([...queryKey, 'on-screen'], refetched, { updatedAt: Date.now() + 1 });
    answer({ data: [run('a', { done: 2 })] });

    await waitFor(() =>
      expect(client.getQueryState(keyBuilder.workflowRunStatusRefresh(queryKey))?.status).toBe(
        'success'
      )
    );
    expect(client.getQueryData([...queryKey, 'on-screen'])).toEqual(refetched);
  });
});
