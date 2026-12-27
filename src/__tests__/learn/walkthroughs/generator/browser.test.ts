// @vitest-environment node
import { EventEmitter } from 'node:events';

import { describe, expect, it, vi } from 'vitest';

import {
  blockWrites,
  forgetSpeciesChoice,
  watchNetwork,
} from '@/features/learn/walkthroughs/generator/browser';
import { NO_FIRST_DATA_HEADER } from '@/query-provider/constants';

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
  async function routes() {
    const added: [string | ((url: URL) => boolean), (route: Route) => unknown][] = [];
    const context = {
      route: async (...route: (typeof added)[number]) => {
        added.push(route);
      },
    };
    await forgetSpeciesChoice(context as unknown as BrowserContext);
    return added;
  }

  it('asks for the pages of a project without first data, which holds the saved species', async () => {
    const [[matches, handle]] = await routes();
    const isPage = (url: string) => typeof matches === 'function' && matches(new URL(url));
    const fallback = vi.fn();
    handle({
      request: () => ({ headers: () => ({ accept: 'text/html' }) }),
      fallback,
    } as unknown as Route);

    expect(isPage('http://localhost:3000/app/virtual-lab/lab-1/project-1/data?s=all')).toBe(true);
    expect(isPage('https://api.test/users/preferences/workspace-hierarchy-species')).toBe(false);
    expect(fallback).toHaveBeenCalledWith({
      headers: { accept: 'text/html', [NO_FIRST_DATA_HEADER]: '1' },
    });
  });

  it('answers a read of the saved species with none saved, and passes a save on to the guard', async () => {
    const handle = (await routes()).at(-1)?.[1];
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
