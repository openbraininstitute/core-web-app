import { QueryClient, QueryClientProvider, QueryObserver } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ActivityStatus } from '@/api/entitycore/types/entities/task-activity';
import {
  invalidateProjectBalance,
  useBalanceRefreshOnTaskCompletion,
} from '@/features/task-runner/hooks/use-balance-refresh';
import { keyBuilder } from '@/ui/use-query-keys/workspace';

import type { ReactNode } from 'react';
import type { TActivityStatus } from '@/api/entitycore/types/entities/task-activity';

const context = { virtualLabId: 'vlab-1', projectId: 'proj-1' };

function setup(initialStatus: TActivityStatus | undefined) {
  const queryClient = new QueryClient();
  const spy = vi.spyOn(queryClient, 'invalidateQueries');
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  const { rerender } = renderHook(
    ({ status }: { status: TActivityStatus | undefined }) =>
      useBalanceRefreshOnTaskCompletion({ status, context }),
    { wrapper, initialProps: { status: initialStatus } }
  );
  return { spy, rerender };
}

function expectBalanceInvalidated(spy: ReturnType<typeof vi.spyOn>) {
  expect(spy).toHaveBeenCalledTimes(2);
  expect(spy).toHaveBeenCalledWith(
    { queryKey: keyBuilder.accounting({ virtualLabId: context.virtualLabId }) },
    { cancelRefetch: false }
  );
  expect(spy).toHaveBeenCalledWith(
    { queryKey: keyBuilder.wallet(context) },
    { cancelRefetch: false }
  );
}

describe('invalidateProjectBalance', () => {
  it('invalidates both the accounting and wallet keys', async () => {
    const queryClient = new QueryClient();
    const spy = vi.spyOn(queryClient, 'invalidateQueries');

    await invalidateProjectBalance({ queryClient, context });

    expectBalanceInvalidated(spy);
  });

  it('builds keys from explicit fields even when context carries extra route params', async () => {
    const queryClient = new QueryClient();
    const spy = vi.spyOn(queryClient, 'invalidateQueries');
    const routeContext = { ...context, campaignId: 'extra-param' } as typeof context;

    await invalidateProjectBalance({ queryClient, context: routeContext });

    expect(spy).toHaveBeenCalledWith(
      { queryKey: keyBuilder.wallet(context) },
      { cancelRefetch: false }
    );
  });
});

describe('invalidateProjectBalance during a running refetch', () => {
  async function showBalance() {
    const queryClient = new QueryClient();
    const server = { balance: 3 };
    const answers: Array<() => void> = [];
    const queryFn = vi.fn(() => {
      const { balance } = server;
      return new Promise<number>((resolve) => answers.push(() => resolve(balance)));
    });
    const observer = new QueryObserver(queryClient, {
      queryKey: keyBuilder.wallet(context),
      queryFn,
    });
    const unsubscribe = observer.subscribe(() => {});
    const answerNext = async () => {
      await vi.waitFor(() => expect(answers.length).toBeGreaterThan(0));
      answers.shift()?.();
    };
    await answerNext();
    await vi.waitFor(() => expect(observer.getCurrentResult().data).toBe(3));
    queryFn.mockClear();
    return { queryClient, server, queryFn, observer, unsubscribe, answerNext };
  }

  it('ends on the balance after the last task, with one more request for all the late calls', async () => {
    const { queryClient, server, queryFn, observer, unsubscribe, answerNext } = await showBalance();

    server.balance = 2;
    const first = invalidateProjectBalance({ queryClient, context });
    server.balance = 1;
    const second = invalidateProjectBalance({ queryClient, context });
    server.balance = 0;
    const third = invalidateProjectBalance({ queryClient, context });
    await answerNext();
    await answerNext();
    await Promise.all([first, second, third]);

    expect(observer.getCurrentResult().data).toBe(0);
    expect(queryFn).toHaveBeenCalledTimes(2);
    unsubscribe();
  });

  it('marks a balance stale when nothing shows it by the time the running refetch ends', async () => {
    const { queryClient, server, unsubscribe, answerNext } = await showBalance();

    server.balance = 2;
    void invalidateProjectBalance({ queryClient, context });
    unsubscribe();
    server.balance = 1;
    const second = invalidateProjectBalance({ queryClient, context });
    await answerNext();
    await second;

    expect(queryClient.getQueryState(keyBuilder.wallet(context))?.isInvalidated).toBe(true);
  });
});

describe('useBalanceRefreshOnTaskCompletion', () => {
  it('does not fire when the first observed status is already terminal', () => {
    const { spy } = setup(ActivityStatus.DONE);
    expect(spy).not.toHaveBeenCalled();
  });

  it('does not fire when status loads terminal after being unknown', () => {
    const { spy, rerender } = setup(undefined);
    rerender({ status: ActivityStatus.DONE });
    expect(spy).not.toHaveBeenCalled();
  });

  it.each([
    [ActivityStatus.PENDING, ActivityStatus.DONE],
    [ActivityStatus.RUNNING, ActivityStatus.ERROR],
    [ActivityStatus.RUNNING, ActivityStatus.CANCELLED],
    [ActivityStatus.CREATED, ActivityStatus.ERROR],
  ])('fires once (both keys) on %s → %s', (from, to) => {
    const { spy, rerender } = setup(from);
    rerender({ status: to });
    expectBalanceInvalidated(spy);
  });

  it('does not fire on active → active transitions', () => {
    const { spy, rerender } = setup(ActivityStatus.PENDING);
    rerender({ status: ActivityStatus.RUNNING });
    expect(spy).not.toHaveBeenCalled();
  });

  it('does not fire again on re-renders with an unchanged status', () => {
    const { spy, rerender } = setup(ActivityStatus.RUNNING);
    rerender({ status: ActivityStatus.DONE });
    rerender({ status: ActivityStatus.DONE });
    rerender({ status: ActivityStatus.DONE });
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('does not fire on terminal → terminal changes', () => {
    const { spy, rerender } = setup(ActivityStatus.RUNNING);
    rerender({ status: ActivityStatus.ERROR });
    spy.mockClear();
    rerender({ status: ActivityStatus.DONE });
    expect(spy).not.toHaveBeenCalled();
  });
});
