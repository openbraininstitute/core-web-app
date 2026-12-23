import { QueryClient, QueryClientProvider, QueryObserver } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TaskActivityType } from '@/api/entitycore/types/entities/task-activity';
import { ApiError } from '@/api/error';
import { ObiOneTaskTypeDict } from '@/api/one/types/task';
import { useTaskLaunchMutation } from '@/features/task-runner/hooks/mutations';
import { keyBuilder } from '@/ui/use-query-keys/workspace';

import type { ReactNode } from 'react';
import type { TObiOneTaskType } from '@/api/one/types/task';

const mocks = vi.hoisted(() => ({
  runTask: vi.fn(),
  notificationError: vi.fn(),
}));

vi.mock('@/api/one/runner', () => ({ runTask: mocks.runTask }));
vi.mock('@/components/notification', () => ({
  useAppNotification: () => ({ error: mocks.notificationError }),
}));
vi.mock('@/features/offline-auth-management', () => ({
  useRunWithOfflineTokenConsent: () => ({ runWithConsent: vi.fn() }),
}));

const context = { virtualLabId: 'vlab-1', projectId: 'proj-1' };

function renderLaunchMutation(obiOneTaskType: TObiOneTaskType, queryClient = new QueryClient()) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return renderHook(
    () =>
      useTaskLaunchMutation({
        context,
        obiOneTaskType,
        executionActivityType: TaskActivityType.IonChannelModelingExecution,
        notificationKey: 'launch',
        failureMessage: 'failed',
        logTopic: 'Task',
      }),
    { wrapper }
  ).result;
}

describe('useTaskLaunchMutation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.runTask.mockResolvedValue({ activity_id: 'activity', job_id: 'job' });
  });

  it('launches ion channel fitting through the launch system, once per config', async () => {
    const taskType = ObiOneTaskTypeDict.IonChannelFitting;
    const result = renderLaunchMutation(taskType);

    await result.current.mutateAsync(['c1', 'c2']);

    expect(mocks.runTask.mock.calls).toEqual([
      [{ ctx: context, task_type: taskType, config_id: 'c1' }],
      [{ ctx: context, task_type: taskType, config_id: 'c2' }],
    ]);
  });

  it('ends the launch without waiting for the balance', async () => {
    const queryClient = new QueryClient();
    const balance = vi.fn(() => new Promise<never>(() => {}));
    const observer = new QueryObserver(queryClient, {
      queryKey: keyBuilder.accounting({ virtualLabId: context.virtualLabId }),
      queryFn: balance,
      initialData: 3,
      staleTime: Infinity,
    });
    const stop = observer.subscribe(() => {});
    const result = renderLaunchMutation(ObiOneTaskTypeDict.IonChannelFitting, queryClient);

    const launch = result.current.mutateAsync('c1').then(() => 'ended');
    const late = new Promise((resolve) => setTimeout(() => resolve('still waiting'), 200));

    await expect(Promise.race([launch, late])).resolves.toBe('ended');
    expect(balance).toHaveBeenCalledTimes(1);
    stop();
  });

  it.each([
    ['the failure message for a non-API error', new Error('boom'), 'failed'],
    [
      "the API's message for an API error",
      new ApiError('Bad request', { message: 'Config not found' }),
      'Config not found',
    ],
  ])('keeps launching the other configs when one fails, showing %s', async (_, error, message) => {
    mocks.runTask.mockRejectedValueOnce(error);
    const result = renderLaunchMutation(ObiOneTaskTypeDict.IonChannelFitting);

    await result.current.mutateAsync(['c1', 'c2']);

    expect(mocks.runTask).toHaveBeenCalledTimes(2);
    expect(mocks.notificationError.mock.calls).toEqual([
      [expect.objectContaining({ message, key: 'launch' })],
    ]);
  });
});
