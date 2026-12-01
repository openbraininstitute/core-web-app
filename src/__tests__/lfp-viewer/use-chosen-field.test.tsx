import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useChosenField } from '@/features/lfp-viewer/use-lfp-summary';

import { answeringRanges, deflated } from './test-ranges';

import type { ReactNode } from 'react';
import type { TLfpSummarySource } from '@/api/small-scale-simulator/simulation-result/lfp-summary';
import type { TLfpField, TLfpSummaryIndex } from '@/features/lfp-viewer/summary';
import type { TFieldChoice, TLfpSummary } from '@/features/lfp-viewer/use-lfp-summary';
import type { WorkspaceContext } from '@/types/common';

vi.mock('@/api/small-scale-simulator/simulation-result/lfp-summary', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  buildLfpSummaryRequest: async () => ({ url: 'u', headers: {} }),
}));

const source: TLfpSummarySource = {
  ctx: {} as WorkspaceContext,
  resultId: 'result',
  assetId: 'asset',
};

// Two groups of an axis over two contacts: their fields of 4 steps, a tile a contact, deflated
// after their chunk table, one stat, two frequencies and their shares at each contact.
const file = new Uint8Array(512);
const table = new BigUint64Array(8);
[
  [1, 2, 3, 4],
  [5, 6, 7, 8],
  [1, 1, 1, 1],
  [2, 2, 2, 2],
].forEach((row, at) => {
  const tile = new Uint8Array(deflated(row));
  file.set(tile, 256 + at * 64);
  table.set([BigInt(256 + at * 64), BigInt(tile.length)], at * 2);
});
file.set(new Uint8Array(table.buffer), 0);
file.set(new Uint8Array(Float32Array.from([10, 20, 30, 40]).buffer), 64);
file.set(new Uint8Array(Float32Array.from([1, 2, 3, 4, 5, 6, 7, 8]).buffer), 128);
file.set(new Uint8Array(Float32Array.from([0.25, 0.5, 0.75, 0.5]).buffer), 192);

const index = {
  time: { start: 0, dt: 0.1, steps: 4 },
  contacts: 2,
  stats: ['rms'],
  axes: [
    { name: 'total', groups: ['total'], scales: [1], psd_frequencies: [1, 2] },
    {
      name: 'mtype',
      groups: ['A', 'B'],
      scales: [1, 1],
      shares: [0.4, 0.6],
      levels: [
        { step: 1, kind: 'value', dataset: '/l0', blocks: { chunks: '/l0_chunks', steps: 4 } },
      ],
      stats: '/stats',
      psd: '/psd',
      psd_frequencies: [1, 2],
      contact_shares: '/shares',
    },
  ],
  datasets: {
    '/l0_chunks': { offset: 0, shape: [2, 2, 1, 2], dtype: '<u8' },
    '/stats': { offset: 64, shape: [2, 2, 1], dtype: '<f4' },
    '/psd': { offset: 128, shape: [2, 2, 2], dtype: '<f4' },
    '/shares': { offset: 192, shape: [2, 2], dtype: '<f4' },
  },
} as unknown as TLfpSummaryIndex;

const summaryOf = (sha256: string): TLfpSummary => ({
  sha256,
  index,
  total: { contacts: 2, bins: 4, binMs: 0.1, start: 0, kind: 'value' } as TLfpField,
  stats: new Float32Array(2),
  psd: new Float32Array(4),
});

function chosen(summary: TLfpSummary, choice: TFieldChoice) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return renderHook(() => useChosenField(source, summary, choice), { wrapper });
}

describe('useChosenField', () => {
  afterEach(() => vi.unstubAllGlobals());

  it("reads a group's chunk table, stats, spectra and shares in one request, then its tiles", async () => {
    const fetchMock = vi.fn(answeringRanges(file));
    vi.stubGlobal('fetch', fetchMock);

    const { result } = chosen(summaryOf('one'), { axis: 1, groups: [1] });

    await waitFor(() => expect(result.current.loading).toBe(false));
    const { field, stats, spectra, shares } = result.current.chosen;
    expect(Array.from(field.data)).toEqual([1, 1, 1, 1, 2, 2, 2, 2]);
    expect(Array.from(stats)).toEqual([30, 40]);
    expect(Array.from(spectra?.psd ?? [])).toEqual([5, 6, 7, 8]);
    expect(Array.from(shares ?? [])).toEqual([0.75, 0.5]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('adds up the shares of the groups ticked', async () => {
    vi.stubGlobal('fetch', vi.fn(answeringRanges(file)));

    const { result } = chosen(summaryOf('two'), { axis: 1, groups: [0, 1] });

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(Array.from(result.current.chosen.shares ?? [])).toEqual([1, 1]);
    expect(result.current.chosen.spectra).toBeNull();
  });

  it('has no shares for the total', () => {
    const { result } = chosen(summaryOf('three'), { axis: 0, groups: [0] });

    expect(result.current.chosen.shares).toBeNull();
    expect(result.current.loading).toBe(false);
  });

  it('shows a field whose shares can not be read without them', async () => {
    vi.stubGlobal('fetch', vi.fn(answeringRanges(file)));
    const [total, mtype] = index.axes;
    const summary = {
      ...summaryOf('four'),
      index: { ...index, axes: [total, { ...mtype, contact_shares: '/gone' }] },
    };

    const { result } = chosen(summary, { axis: 1, groups: [1] });

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.failed).toBe(false);
    expect(Array.from(result.current.chosen.field.data)).toEqual([1, 1, 1, 1, 2, 2, 2, 2]);
    expect(result.current.chosen.shares).toBeNull();
  });

  it('stops reading once nobody wants what is read', async () => {
    const signals: AbortSignal[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init: RequestInit) => {
        if (init.signal) signals.push(init.signal);
        return new Promise<Response>(() => {});
      })
    );

    const { unmount } = chosen(summaryOf('five'), { axis: 1, groups: [1] });
    await waitFor(() => expect(signals).toHaveLength(1));
    expect(signals[0].aborted).toBe(false);
    unmount();

    await waitFor(() => expect(signals[0].aborted).toBe(true));
  });
});
