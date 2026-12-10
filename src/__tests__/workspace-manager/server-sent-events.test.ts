import { describe, expect, it } from 'vitest';

import { readServerSentEvents } from '@/api/workspace-manager/utils';

function body(...chunks: string[]) {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
}

async function collect(stream: ReadableStream<Uint8Array>) {
  const events = [];
  for await (const event of readServerSentEvents(stream)) events.push(event);
  return events;
}

describe('readServerSentEvents', () => {
  it('yields events split across chunks and skips keep-alive comments', async () => {
    const events = await collect(
      body(
        'event: step\ndata: {"step":"ident',
        'ity","status":"passed"}\n\n: keep-alive\n\n',
        'event: done\ndata: {"status":"COMPLETED"}\n\n'
      )
    );
    expect(events).toEqual([
      { event: 'step', data: { step: 'identity', status: 'passed' } },
      { event: 'done', data: { status: 'COMPLETED' } },
    ]);
  });

  it('drops an unfinished last block', async () => {
    expect(await collect(body('event: step\ndata: {"a":1}'))).toEqual([]);
  });
});
