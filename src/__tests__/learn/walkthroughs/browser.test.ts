// @vitest-environment node
import { EventEmitter } from 'node:events';

import { describe, expect, it } from 'vitest';

import { watchNetwork } from '@/features/learn/walkthroughs/generator/browser';

import type { Page } from 'playwright';

describe('watchNetwork', () => {
  it('removes its page listeners on stop, so a reused page does not pile them up', () => {
    const page = new EventEmitter();
    const events = ['request', 'requestfinished', 'requestfailed'];
    for (let run = 0; run < 3; run++) watchNetwork(page as unknown as Page).stop();
    expect(events.map((e) => page.listenerCount(e))).toEqual([0, 0, 0]);
  });
});
