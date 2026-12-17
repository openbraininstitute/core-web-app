import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

import { chromium } from 'playwright';

import { ASSISTANT_PANEL, HOME_PAGE, SHOT, SHOT_SCALE } from '../constants.ts';
import { pageHref } from '../helpers.ts';
import { profileDir, settingsFile } from './paths.ts';

import type { BrowserContext, LaunchOptions, Page, Request } from 'playwright';
import type { TNetwork, TSettings } from '../types.ts';

export const PROJECT_PATH = /^\/app\/virtual-lab\/[\w-]+\/[\w-]+/;

const BUSY =
  '[aria-busy="true"], [data-slot="skeleton"], .animate-pulse, .ant-skeleton, .ant-spin-spinning';

const DEV_TOOLS = [
  'nextjs-portal',
  '.tsqd-parent-container',
  '.tsqd-open-btn-container',
  '.tsqd-main-panel',
  '[class*="jotai-devtools"]',
];

const HIDE_DEV_TOOLS = `${DEV_TOOLS.join(', ')} { display: none !important; }`;

export const SHOT_STYLE = `[data-testid="user-profile-button"] { color: transparent !important; } ${HIDE_DEV_TOOLS}`;

/** Hides the local dev tools on every page load, so they never cover what a step clicks. */
async function hideDevTools(context: BrowserContext) {
  await context.addInitScript((css) => {
    document.addEventListener('DOMContentLoaded', () => {
      const style = document.createElement('style');
      style.textContent = css;
      document.head.append(style);
    });
  }, HIDE_DEV_TOOLS);
}

const READ_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** Aborts every request that could change data, but the app's own sign-in refresh; returns what it blocked. */
export async function blockWrites(context: BrowserContext, url: string): Promise<string[]> {
  const auth = new URL('/api/auth/', url).href;
  const blocked: string[] = [];
  await context.route('**/*', (route) => {
    const request = route.request();
    if (READ_METHODS.has(request.method()) || request.url().startsWith(auth))
      return route.fallback();
    blocked.push(`${request.method()} ${request.url().split('?')[0]}`);
    return route.abort('blockedbyclient');
  });
  return blocked;
}

/** Starts every run with the OBI Assistant closed, keeping the user's other flags in the cookie. */
export async function closeAssistant(context: BrowserContext, url: string) {
  const { cookie, key, collapsed } = ASSISTANT_PANEL;
  const [saved] = await context.cookies(url).then((all) => all.filter((c) => c.name === cookie));
  let flags: Record<string, unknown> = {};
  try {
    flags = saved ? JSON.parse(decodeURIComponent(saved.value)) : {};
  } catch {}
  await context.addCookies([
    {
      name: cookie,
      value: encodeURIComponent(JSON.stringify({ ...flags, [key]: collapsed })),
      url,
    },
  ]);
}

export async function readSettings(url: string): Promise<TSettings> {
  const text = await readFile(settingsFile(url), 'utf8').catch(() => '{}');
  return JSON.parse(text) as TSettings;
}

export async function writeSettings(url: string, settings: TSettings) {
  await mkdir(dirname(settingsFile(url)), { recursive: true });
  await writeFile(settingsFile(url), `${JSON.stringify(settings, null, 2)}\n`);
}

/** Real Chrome with a per-address profile: social sign-in turns away browsers flagged as automated. */
export async function openBrowser(url: string, show: boolean): Promise<BrowserContext> {
  const context = await launch(url, show);
  await hideDevTools(context);
  return context;
}

async function launch(url: string, show: boolean): Promise<BrowserContext> {
  const dir = profileDir(url);
  await mkdir(dir, { recursive: true });
  const options: LaunchOptions & Parameters<typeof chromium.launchPersistentContext>[1] = {
    headless: !show,
    viewport: { width: SHOT.w, height: SHOT.h },
    deviceScaleFactor: SHOT_SCALE,
    reducedMotion: 'reduce',
    colorScheme: 'light',
    locale: 'en-GB',
    ignoreDefaultArgs: ['--enable-automation'],
    args: ['--disable-blink-features=AutomationControlled'],
  };
  try {
    return await chromium.launchPersistentContext(dir, { ...options, channel: 'chrome' });
  } catch (error) {
    const message = String(error);
    if (message.includes('ProcessSingleton') || message.includes('SingletonLock'))
      throw new Error(
        'The walkthrough browser is already open (another run?). Close it and try again.'
      );
    if (!/chrome[\s\S]*(not found|is not installed|executable doesn't exist)/i.test(message))
      throw error;
    console.warn('Google Chrome is not installed: using Playwright Chromium.');
    try {
      return await chromium.launchPersistentContext(dir, options);
    } catch {
      throw new Error(
        'No browser found. Install Google Chrome, or run: pnpm exec playwright install chromium'
      );
    }
  }
}

export function pageUrl(url: string, project: string, page: string): string {
  return new URL(pageHref(page, project), url).toString();
}

export async function isSignedIn(page: Page, url: string, project: string): Promise<boolean> {
  await page.goto(pageUrl(url, project, HOME_PAGE), { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('load').catch(() => undefined);
  const now = new URL(page.url());
  return now.origin === new URL(url).origin && now.pathname.startsWith(project);
}

/** Counts the page's open requests, so a step waits until the network is quiet. */
export function watchNetwork(page: Page, stale = 10_000) {
  const open = new Map<Request, number>();
  const ignored = new Set(['websocket', 'eventsource', 'media', 'manifest']);
  page.on('request', (r) => {
    if (!ignored.has(r.resourceType())) open.set(r, Date.now());
  });
  const done = (r: Request) => {
    open.delete(r);
  };
  page.on('requestfinished', done);
  page.on('requestfailed', done);
  const busy = () => [...open.values()].some((since) => Date.now() - since < stale);
  return {
    async quiet(idle = 500, most = 15_000) {
      const end = Date.now() + most;
      let calm = Date.now();
      while (Date.now() < end) {
        if (busy()) calm = Date.now();
        else if (Date.now() - calm >= idle) return;
        await new Promise((r) => setTimeout(r, 100));
      }
    },
  };
}

/** Waits for the page to load, the network to go quiet, spinners to go and fonts to load. */
export async function settle(page: Page, network: TNetwork) {
  await page.waitForLoadState('load').catch(() => undefined);
  await network.quiet();
  await page
    .waitForFunction((busy) => !document.querySelector(busy), BUSY, { timeout: 20_000 })
    .catch(() => console.warn('  (something still looks like it is loading: going on)'));
  await network.quiet(300, 5_000);
  await page.evaluate(
    () =>
      document.fonts.ready.then(
        () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
      ) as Promise<unknown>
  );
}
