import { ApolloClient, ApolloLink, InMemoryCache } from '@apollo/client';
import { ApolloProvider } from '@apollo/client/react';
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { ActivityStatus } from '@/api/entitycore/types/entities/task-activity';
import { typePolicies } from '@/api/workspace-manager/cache';
import {
  invalidateProjectBalance,
  useBalanceRefreshOnTaskCompletion,
} from '@/features/task-runner/hooks/use-balance-refresh';

import type { ReactNode } from 'react';
import type { TActivityStatus } from '@/api/entitycore/types/entities/task-activity';

const context = { virtualLabId: 'vlab-1', projectId: 'proj-1' };

const newClient = () =>
  new ApolloClient({ cache: new InMemoryCache({ typePolicies }), link: ApolloLink.empty() });

function setup(initialStatus: TActivityStatus | undefined) {
  const client = newClient();
  const spy = vi.spyOn(client.cache, 'evict');
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ApolloProvider client={client}>{children}</ApolloProvider>
  );
  const { rerender } = renderHook(
    ({ status }: { status: TActivityStatus | undefined }) =>
      useBalanceRefreshOnTaskCompletion({ status, context }),
    { wrapper, initialProps: { status: initialStatus } }
  );
  return { spy, rerender };
}

function expectBalanceEvicted(spy: ReturnType<typeof vi.spyOn>) {
  expect(spy).toHaveBeenCalledTimes(2);
  expect(spy).toHaveBeenCalledWith({ id: 'VirtualLab:{"uuid":"vlab-1"}', fieldName: 'balance' });
  expect(spy).toHaveBeenCalledWith({ id: 'Project:{"uuid":"proj-1"}', fieldName: 'balance' });
}

describe('invalidateProjectBalance', () => {
  it('evicts the lab and the project balance', () => {
    const client = newClient();
    const spy = vi.spyOn(client.cache, 'evict');

    invalidateProjectBalance({ client, context });

    expectBalanceEvicted(spy);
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
  ])('fires once on %s → %s', (from, to) => {
    const { spy, rerender } = setup(from);
    rerender({ status: to });
    expectBalanceEvicted(spy);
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
