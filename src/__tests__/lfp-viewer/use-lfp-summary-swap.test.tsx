import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  getLfpSummaryIndex,
  requestLfpSummary,
} from '@/api/small-scale-simulator/simulation-result/lfp-summary';
import { LfpViewer } from '@/features/lfp-viewer/lfp-viewer';
import { LfpSummaryChangedError } from '@/features/lfp-viewer/summary';
import { useLfpSummary } from '@/features/lfp-viewer/use-lfp-summary';
import { keyBuilderLfpSummary } from '@/ui/use-query-keys/lfp-summary';

import type { ReactNode } from 'react';
import type { ISimulationResult } from '@/api/entitycore/types/entities/simulation-result';
import type { IAsset } from '@/api/entitycore/types/shared/global';
import type {
  TLfpSummarySource,
  TLfpSummaryStatus,
} from '@/api/small-scale-simulator/simulation-result/lfp-summary';
import type { TLfpSummary } from '@/features/lfp-viewer/use-lfp-summary';
import type { WorkspaceContext } from '@/types/common';

vi.mock('@/api/small-scale-simulator/simulation-result/lfp-summary', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  getLfpSummaryIndex: vi.fn(),
  requestLfpSummary: vi.fn(),
}));
vi.mock('@/features/spike-viewer/simulation-context', () => ({
  useSimulation: () => ({ model: null }),
}));
vi.mock('@/features/lfp-viewer/lfp-scene', () => ({ LfpScene: () => null }));
vi.mock('@/features/lfp-viewer/lfp-statistics', () => ({ LfpStatistics: () => null }));

const ctx = {} as WorkspaceContext;
const source: TLfpSummarySource = { ctx, resultId: 'result', assetId: 'asset' };
const ready = (sha256: string) => ({ state: 'ready', sha256, size: 1 }) as TLfpSummaryStatus;
const building = { state: 'building' } as TLfpSummaryStatus;
// No contacts, for the view to be a line of text
const summaryOf = (sha256: string) => ({ sha256, index: { contacts: 0 } }) as TLfpSummary;
const VIEW = 'This LFP report has no contacts';
const PROBLEM = /problem reading/;

const indexRead = vi.mocked(getLfpSummaryIndex);
const statusRead = vi.mocked(requestLfpSummary);

let queryClient: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
);
// TanStack Query tells its observers in a later task
const redrawn = () => new Promise((resolve) => setTimeout(resolve, 10));
const setStatus = (status: TLfpSummaryStatus) =>
  act(async () => {
    queryClient.setQueryData(keyBuilderLfpSummary.status(source), status);
    await redrawn();
  });
const summaryFailed = (sha256: string) =>
  waitFor(() =>
    expect(queryClient.getQueryState(keyBuilderLfpSummary.data(source, sha256))?.status).toBe(
      'error'
    )
  );

const open = () => renderHook(() => useLfpSummary(source), { wrapper });
const openViewer = () =>
  render(
    <LfpViewer
      entity={{ id: 'result' } as ISimulationResult}
      asset={{ id: 'asset' } as IAsset}
      ctx={ctx}
      report={null}
    />,
    { wrapper }
  );

beforeEach(() => {
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, retryDelay: 0 } } });
  queryClient.setQueryData(keyBuilderLfpSummary.status(source), ready('a'));
  queryClient.setQueryData(keyBuilderLfpSummary.data(source, 'a'), summaryOf('a'));
  indexRead.mockReset();
  statusRead.mockReset();
});
afterEach(() => queryClient.clear());

describe('useLfpSummary', () => {
  it('keeps the old summary while the rebuilt one is read', async () => {
    indexRead.mockReturnValue(new Promise(() => {}));
    const { result } = open();

    await setStatus(ready('b'));

    await waitFor(() => expect(indexRead).toHaveBeenCalledWith(source, 'b'));
    expect(result.current.summary?.sha256).toBe('a');
  });

  it('keeps the old summary when the rebuilt one can not be read, after two retries', async () => {
    indexRead.mockRejectedValue(new Error('the network'));
    const { result } = open();

    await setStatus(ready('b'));
    await summaryFailed('b');
    await act(redrawn);

    expect(indexRead).toHaveBeenCalledTimes(3);
    expect(result.current.summaryError).not.toBeNull();
    expect(result.current.summary?.sha256).toBe('a');
  });

  it('does not retry a summary that changed, and asks the status', async () => {
    indexRead.mockRejectedValue(new LfpSummaryChangedError());
    statusRead.mockResolvedValue(ready('b'));
    open();

    await setStatus(ready('b'));
    await summaryFailed('b');

    expect(indexRead).toHaveBeenCalledTimes(1);
    expect(statusRead).toHaveBeenCalledTimes(1);
  });
});

describe('LfpViewer', () => {
  it('keeps the view through a failed status poll', async () => {
    statusRead.mockRejectedValue(new Error('the network'));
    openViewer();
    expect(screen.getByText(VIEW)).toBeTruthy();

    await act(async () => {
      await queryClient.refetchQueries({ queryKey: keyBuilderLfpSummary.status(source) });
      await redrawn();
    });

    expect(queryClient.getQueryState(keyBuilderLfpSummary.status(source))?.status).toBe('error');
    expect(screen.queryByText(PROBLEM)).toBeNull();
    expect(screen.getByText(VIEW)).toBeTruthy();
  });

  it('keeps the view when the rebuilt summary can not be read', async () => {
    indexRead.mockRejectedValue(new Error('the network'));
    openViewer();

    await setStatus(ready('b'));
    await summaryFailed('b');
    await act(redrawn);

    expect(screen.queryByText(PROBLEM)).toBeNull();
    expect(screen.getByText(VIEW)).toBeTruthy();
  });

  it('keeps the view while the report is summarised again', async () => {
    openViewer();

    await setStatus(building);

    expect(screen.queryByText('Summarising this LFP report')).toBeNull();
    expect(screen.getByText(VIEW)).toBeTruthy();
  });

  it('says so when there is nothing to show', async () => {
    queryClient.removeQueries({ queryKey: keyBuilderLfpSummary.data(source, 'a') });
    indexRead.mockRejectedValue(new Error('the network'));
    openViewer();

    expect(await screen.findByText(PROBLEM)).toBeTruthy();
  });
});
