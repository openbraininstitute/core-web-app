import {
  QueryClient,
  QueryClientProvider,
  useInfiniteQuery,
  useQuery,
} from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import {
  DEFAULT_ORDER,
  researchLogQuery,
  researchLogsQuery,
  useUpdateLog,
} from '@/features/logbook/api/research-logs';

import type { ReactNode } from 'react';

const api = vi.hoisted(() => ({ log: vi.fn(), logs: vi.fn(), update: vi.fn() }));
vi.mock('@/api/entitycore/queries/general/research-log', () => ({
  getResearchLog: api.log,
  getResearchLogs: api.logs,
  createResearchLog: vi.fn(),
}));
vi.mock('@/api/entitycore/queries/general/entity', () => ({ updateEntity: api.update }));

const project = { virtualLabId: 'lab', projectId: 'project' };
const filter = { search: '', public: true, project: true, order: DEFAULT_ORDER };
const logOf = (name: string) => ({ id: 'log', name });
const pageOf = (name: string) => ({
  data: [logOf(name)],
  pagination: { page: 1, page_size: 20, total_items: 1 },
});

test('a renamed log keeps its new name when a read begun before the change ends after it', async () => {
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  api.log.mockResolvedValueOnce(logOf('old'));
  api.logs.mockResolvedValueOnce(pageOf('old'));
  const { result } = renderHook(
    () => ({
      log: useQuery(researchLogQuery(project, 'log')),
      logs: useInfiniteQuery(researchLogsQuery(project, filter)),
      update: useUpdateLog(project),
    }),
    { wrapper }
  );
  const names = () => [result.current.log.data?.name, result.current.logs.data?.logs[0]?.name];
  await waitFor(() => expect(names()).toEqual(['old', 'old']));

  const lateLog = Promise.withResolvers<unknown>();
  const lateLogs = Promise.withResolvers<unknown>();
  api.log.mockReturnValueOnce(lateLog.promise).mockResolvedValue(logOf('new'));
  api.logs.mockReturnValueOnce(lateLogs.promise).mockResolvedValue(pageOf('new'));
  act(() => {
    void result.current.log.refetch();
    void result.current.logs.refetch();
  });
  api.update.mockResolvedValueOnce(logOf('new'));
  await act(() => result.current.update.mutateAsync({ id: 'log', name: 'new' }));
  await act(async () => {
    lateLog.resolve(logOf('old'));
    lateLogs.resolve(pageOf('old'));
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
  expect(names()).toEqual(['new', 'new']);
});

test('a renamed log keeps its new name when the first read of the lists ends after the change', async () => {
  const client = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const lateLogs = Promise.withResolvers<unknown>();
  api.logs.mockReset();
  api.logs.mockReturnValueOnce(lateLogs.promise).mockResolvedValue(pageOf('new'));
  const { result } = renderHook(
    () => ({
      logs: useInfiniteQuery(researchLogsQuery(project, filter)),
      update: useUpdateLog(project),
    }),
    { wrapper }
  );
  api.update.mockResolvedValueOnce(logOf('new'));
  await act(() => result.current.update.mutateAsync({ id: 'log', name: 'new' }));
  await act(async () => {
    lateLogs.resolve(pageOf('old'));
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
  await waitFor(() => expect(result.current.logs.data?.logs[0]?.name).toBe('new'));
});
