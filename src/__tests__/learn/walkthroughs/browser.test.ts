// @vitest-environment node
import { EventEmitter } from 'node:events';

import { describe, expect, it, vi } from 'vitest';

import {
  blockWrites,
  forgetSpeciesChoice,
  watchNetwork,
} from '@/features/learn/walkthroughs/generator/browser';

import type { BrowserContext, Page, Route } from 'playwright';

describe('watchNetwork', () => {
  it('removes its page listeners on stop, so a reused page does not pile them up', () => {
    const page = new EventEmitter();
    const events = ['request', 'requestfinished', 'requestfailed'];
    for (let run = 0; run < 3; run++) watchNetwork(page as unknown as Page).stop();
    expect(events.map((e) => page.listenerCount(e))).toEqual([0, 0, 0]);
  });
});

describe('blockWrites', () => {
  const APP = 'http://localhost:3001';

  async function guard() {
    let handle: ((route: Route) => unknown) | undefined;
    const context = {
      route: async (_: string, handler: (route: Route) => unknown) => {
        handle = handler;
      },
    };
    const blocked = await blockWrites(context as unknown as BrowserContext, APP);
    const send = (method: string, url: string) => {
      const route = {
        request: () => ({ method: () => method, url: () => url }),
        fallback: vi.fn(),
        abort: vi.fn(),
      };
      handle?.(route as unknown as Route);
      return route;
    };
    return { blocked, send };
  }

  it('lets reads through and blocks every write, listed without its query string', async () => {
    const { blocked, send } = await guard();
    for (const method of ['GET', 'HEAD', 'OPTIONS'])
      expect(send(method, `${APP}/api/projects`).fallback).toHaveBeenCalledOnce();
    for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
      const route = send(method, `${APP}/api/projects/1?force=true`);
      expect(route.abort).toHaveBeenCalledWith('blockedbyclient');
      expect(route.fallback).not.toHaveBeenCalled();
    }
    expect(blocked).toEqual([
      `POST ${APP}/api/projects/1`,
      `PUT ${APP}/api/projects/1`,
      `PATCH ${APP}/api/projects/1`,
      `DELETE ${APP}/api/projects/1`,
    ]);
  });

  it('keeps the sign-in open on the app, and blocks the same path on another host', async () => {
    const { blocked, send } = await guard();
    expect(send('POST', `${APP}/api/auth/session`).fallback).toHaveBeenCalledOnce();
    expect(send('POST', 'https://elsewhere.test/api/auth/session').abort).toHaveBeenCalledOnce();
    expect(blocked).toEqual(['POST https://elsewhere.test/api/auth/session']);
  });
});

describe('forgetSpeciesChoice', () => {
  it('answers a read of the saved species with none saved, and passes a save on to the guard', async () => {
    let handle: ((route: Route) => unknown) | undefined;
    const context = {
      route: async (_: string, handler: (route: Route) => unknown) => {
        handle = handler;
      },
    };
    await forgetSpeciesChoice(context as unknown as BrowserContext);
    const send = (method: string) => {
      const route = {
        request: () => ({ method: () => method }),
        fulfill: vi.fn(),
        fallback: vi.fn(),
      };
      handle?.(route as unknown as Route);
      return route;
    };
    expect(send('GET').fulfill).toHaveBeenCalledWith({
      json: { message: 'No preference saved', data: null },
    });
    const save = send('PATCH');
    expect(save.fallback).toHaveBeenCalledOnce();
    expect(save.fulfill).not.toHaveBeenCalled();
  });
});
