import { expect, test, vi } from 'vitest';

import { listenLogs } from '@/features/logbook/api/logs-feed';

const URL = 'https://logbook.test/v1/research/feed';

// A response whose body sends these chunks, then ends; or, with `open`, stays open.
function streamOf(chunks: readonly string[], open = false): Response {
  const encoder = new TextEncoder();
  return new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        chunks.forEach((chunk) => controller.enqueue(encoder.encode(chunk)));
        if (!open) controller.close();
      },
    }),
    { headers: { 'content-type': 'text/event-stream' } }
  );
}

test('each logs event, even split over chunks, is heard; comments are not; a reopen reads once', async () => {
  const stop = new AbortController();
  const onChange = vi.fn();
  const fetchFn = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(
      streamOf([
        ': open\n\n',
        'event: lo',
        'gs\ndata: {}\n\n: ping\n\n',
        'event: logs\ndata: {}\n\n',
      ])
    )
    .mockResolvedValueOnce(streamOf([': open\n\n'], true));
  void listenLogs({
    url: URL,
    token: async () => 'T',
    onChange,
    signal: stop.signal,
    retryMs: 1,
    fetchFn,
  });

  await vi.waitFor(() => expect(fetchFn).toHaveBeenCalledTimes(2));
  await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(3)); // two events, then the reopen
  expect(fetchFn.mock.calls[0]?.[1]?.headers).toMatchObject({ authorization: 'Bearer T' });
  stop.abort();
});

test('a refused or failed open is tried again, and the first good open reads nothing', async () => {
  const stop = new AbortController();
  const onChange = vi.fn();
  const fetchFn = vi
    .fn<typeof fetch>()
    .mockRejectedValueOnce(new TypeError('network'))
    .mockResolvedValueOnce(new Response(null, { status: 401 }))
    .mockResolvedValueOnce(streamOf([': open\n\n'], true));
  void listenLogs({
    url: URL,
    token: async () => 'T',
    onChange,
    signal: stop.signal,
    retryMs: 1,
    fetchFn,
  });

  await vi.waitFor(() => expect(fetchFn).toHaveBeenCalledTimes(3));
  expect(onChange).not.toHaveBeenCalled();
  stop.abort();
});

test('an abort ends the loop', async () => {
  const stop = new AbortController();
  stop.abort();
  const fetchFn = vi.fn<typeof fetch>();
  await listenLogs({
    url: URL,
    token: async () => 'T',
    onChange: vi.fn(),
    signal: stop.signal,
    fetchFn,
  });
  expect(fetchFn).not.toHaveBeenCalled();
});
