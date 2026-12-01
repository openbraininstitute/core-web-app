import { useQueryClient } from '@tanstack/react-query';
import { delay, isNil } from 'es-toolkit';
import { useEffect } from 'react';

import { logsFeedUrl } from '@/api/logbook/utils';
import {
  LOGS_FEED_RETRY_MAX_MS,
  LOGS_FEED_RETRY_MS,
  LOGS_NOTICE_SPREAD_MS,
} from '@/features/logbook/constants';
import { getClientSession } from '@/hooks/session';
import { keyBuilderLogbook } from '@/ui/use-query-keys/logbook';

interface IListenLogs {
  readonly url: string;
  readonly token: () => Promise<string>;
  readonly onChange: () => void;
  readonly signal: AbortSignal;
  readonly retryMs?: number;
  readonly fetchFn?: typeof fetch;
}

const LOGS_EVENT = /^event: logs$/m;

async function readFrames(body: ReadableStream<Uint8Array>, onFrame: (frame: string) => void) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let rest = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    const frames = (rest + decoder.decode(value, { stream: true })).split('\n\n');
    rest = frames.pop() ?? '';
    frames.forEach(onFrame);
  }
}

// The server's logs feed (server-sent events) read with fetch, since EventSource cannot send a
// token. It opens again after a jittered, doubling wait; after each reopen the list is read once,
// because the changes made in between were not sent.
export async function listenLogs({
  url,
  token,
  onChange,
  signal,
  retryMs = LOGS_FEED_RETRY_MS,
  fetchFn = fetch,
}: IListenLogs): Promise<void> {
  let wait = retryMs;
  let opened = false;
  while (!signal.aborted) {
    try {
      const response = await fetchFn(url, {
        headers: { authorization: `Bearer ${await token()}`, accept: 'text/event-stream' },
        signal,
      });
      if (response.ok && !isNil(response.body)) {
        if (opened) onChange();
        opened = true;
        wait = retryMs;
        await readFrames(response.body, (frame) => {
          if (LOGS_EVENT.test(frame)) onChange();
        });
      }
    } catch {
      // network down, server stopping or aborted: the wait below decides
    }
    if (signal.aborted) return;
    await delay(wait * (0.5 + Math.random()), { signal }).catch(() => undefined);
    wait = Math.min(wait * 2, LOGS_FEED_RETRY_MAX_MS);
  }
}

const sessionToken = async (): Promise<string> => (await getClientSession())?.accessToken ?? '';

export function useLogsFeed(projectId: string): void {
  const queries = useQueryClient();
  useEffect(() => {
    const stop = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onChange = (): void => {
      if (!isNil(timer)) return;
      timer = setTimeout(() => {
        timer = undefined;
        void queries.invalidateQueries({ queryKey: keyBuilderLogbook.logs(projectId) });
      }, Math.random() * LOGS_NOTICE_SPREAD_MS);
    };
    void listenLogs({ url: logsFeedUrl(), token: sessionToken, onChange, signal: stop.signal });
    return () => {
      stop.abort();
      clearTimeout(timer);
    };
  }, [queries, projectId]);
}
