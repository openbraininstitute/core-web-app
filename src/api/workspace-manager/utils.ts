import { authApiClient } from '@/api/api-client';
import { config } from '@/config';

import type { WorkspaceContext } from '@/types/common';

export async function workspaceManagerApi() {
  return authApiClient(`${config.VIRTUAL_LAB_API_URL}/v2`);
}

export function labHeaders(virtualLabId: string) {
  return { 'virtual-lab-id': virtualLabId };
}

export function projectHeaders({ virtualLabId, projectId }: WorkspaceContext) {
  return { 'virtual-lab-id': virtualLabId, 'project-id': projectId };
}

/** UUIDv7 (RFC 9562), for the routes whose summary says "Needs an Idempotency-Key". */
export function idempotencyKey(now: number = Date.now()): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  for (let i = 0; i < 6; i += 1) bytes[i] = Math.floor(now / 2 ** (8 * (5 - i))) & 0xff;
  bytes[6] = (bytes[6] & 0x0f) | 0x70;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function idempotencyHeaders(key: string) {
  return { 'Idempotency-Key': key };
}

/** Yields each `event:` / `data:` block of a server-sent event body; comment blocks are skipped. */
export async function* readServerSentEvents(
  body: ReadableStream<Uint8Array>
): AsyncGenerator<{ event: string; data: unknown }> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return;
      buffer += decoder.decode(value, { stream: true });
      const blocks = buffer.split('\n\n');
      buffer = blocks.pop() ?? '';
      for (const block of blocks) {
        const lines = block.split('\n');
        const event = lines
          .find((line) => line.startsWith('event:'))
          ?.slice(6)
          .trim();
        const data = lines
          .filter((line) => line.startsWith('data:'))
          .map((line) => line.slice(5).trim())
          .join('\n');
        if (event && data) yield { event, data: JSON.parse(data) };
      }
    }
  } finally {
    reader.releaseLock();
  }
}

export const PAGE_LIMIT = 100;

type TPageOf<T> = { items: T[]; pageInfo: { hasNextPage: boolean }; totalCount: number };

/** Read every page of a list route into one page: the first, then the rest in parallel from its totalCount. */
export async function allPages<TPage extends TPageOf<unknown>>(
  read: (page: { offset: number; limit: number }) => Promise<TPage>
): Promise<TPage> {
  const first = await read({ offset: 0, limit: PAGE_LIMIT });
  if (!first.pageInfo.hasNextPage) return first;
  const offsets = Array.from(
    { length: Math.ceil(first.totalCount / PAGE_LIMIT) - 1 },
    (_, i) => (i + 1) * PAGE_LIMIT
  );
  const rest = await Promise.all(offsets.map((offset) => read({ offset, limit: PAGE_LIMIT })));
  const last = rest.at(-1) ?? first;
  return { ...last, items: [first, ...rest].flatMap((page) => page.items) };
}
