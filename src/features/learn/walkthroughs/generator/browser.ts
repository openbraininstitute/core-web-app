import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

import { chromium } from 'playwright';

import { NO_FIRST_DATA_HEADER } from '../../../../query-provider/constants.ts';
import { ASSISTANT_PANEL, HOME_PAGE, SHOT, SHOT_SCALE } from '../constants.ts';
import { pageHref } from '../helpers.ts';
import { profileDir, settingsFile } from './paths.ts';

import type { BrowserContext, LaunchOptions, Page, Request } from 'playwright';
import type { TNetwork, TSettings } from '../types.ts';

/**
 * Matches the start of a project's path, `/app/virtual-lab/<lab>/<project>`, in a URL pathname.
 * `login` uses it to see when the user has opened a project and to save that project's path.
 */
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

/**
 * CSS applied to every screenshot. It hides the user's name in the profile button and the local
 * dev tools. The lab name, project name and credits still show.
 */
export const SHOT_STYLE = `[data-testid="user-profile-button"] { color: transparent !important; } ${HIDE_DEV_TOOLS}`;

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

/**
 * Makes a run read-only. It aborts every request in the browser context that is not `GET`, `HEAD`
 * or `OPTIONS`, except requests to the app's own `/api/auth/` path, which keep the sign-in alive.
 * The route stays until the caller removes it with `context.unrouteAll()`.
 *
 * @param context - The browser context to guard.
 * @param url - The app's address; its `/api/auth/` path stays open.
 * @returns A list that grows while the route is active, with one `METHOD url` entry (no query
 *   string) for each blocked request.
 * @throws When `url` is not a valid URL, or when Playwright cannot add the route.
 */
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

/**
 * Answers the app's request for the user's saved species and region with "none saved", so every
 * run starts from what a new user sees instead of the author's last choice. The choice lives on
 * the server, so clearing the browser's storage does not reset it. The project's pages are asked
 * for without first data, because the saved choice is part of it. Saving a choice stays blocked by
 * {@link blockWrites}. The routes stay until the caller removes them with `context.unrouteAll()`.
 *
 * @param context - The browser context to answer for.
 * @throws When Playwright cannot add a route.
 */
export async function forgetSpeciesChoice(context: BrowserContext): Promise<void> {
  await context.route(
    (url) => PROJECT_PATH.test(url.pathname),
    (route) =>
      route.fallback({ headers: { ...route.request().headers(), [NO_FIRST_DATA_HEADER]: '1' } })
  );
  await context.route('**/users/preferences/workspace-hierarchy-species', (route) =>
    READ_METHODS.has(route.request().method())
      ? route.fulfill({ json: { message: 'No preference saved', data: null } })
      : route.fallback()
  );
}

/**
 * Starts every run with the OBI Assistant panel closed. It reads the app's feature-flags cookie,
 * sets the panel flag to collapsed and writes the cookie back, keeping the user's other flags.
 * A cookie that is not valid JSON is replaced.
 *
 * @param context - The browser context whose cookie to change.
 * @param url - The app's address the cookie belongs to.
 * @throws When Playwright cannot read or write the cookies.
 */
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

/**
 * Reads the settings saved by `login` for one app address, such as the project to run in.
 *
 * @param url - The app's address; each address has its own settings file.
 * @returns The saved settings, or `{}` when the file cannot be read.
 * @throws A `SyntaxError` when the file is not valid JSON, or a `TypeError` when `url` is not a
 *   valid URL.
 */
export async function readSettings(url: string): Promise<TSettings> {
  const text = await readFile(settingsFile(url), 'utf8').catch(() => '{}');
  return JSON.parse(text) as TSettings;
}

/**
 * Saves the settings for one app address, creating its cache folder when needed.
 *
 * @param url - The app's address; each address has its own settings file.
 * @param settings - The settings to save, such as the project path.
 * @throws When the folder or the file cannot be written, or when `url` is not a valid URL.
 */
export async function writeSettings(url: string, settings: TSettings) {
  await mkdir(dirname(settingsFile(url)), { recursive: true });
  await writeFile(settingsFile(url), `${JSON.stringify(settings, null, 2)}\n`);
}

/**
 * Opens the browser for a run, with one saved profile per app address so the sign-in is kept.
 * It uses the installed Google Chrome without the automation flags, because social sign-in turns
 * away browsers flagged as automated, and falls back to Playwright Chromium when Chrome is missing.
 * The window has the screenshot size, light colours and reduced motion, and the local dev tools
 * are hidden on every page.
 *
 * @param url - The app's address; it picks the browser profile.
 * @param show - `true` opens a visible window; `false` runs without one.
 * @returns The browser context; close it when the run ends.
 * @throws When the profile is already in use by another run ("The walkthrough browser is already
 *   open"), when neither Chrome nor Playwright Chromium can start ("No browser found"), or with the
 *   launch error itself for any other failure.
 */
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

/**
 * Builds the full URL of a page in the project.
 *
 * @param url - The app's address.
 * @param project - The project's path, such as `/app/virtual-lab/<lab>/<project>`.
 * @param page - A part of the project (`data`, `workflows`, ...), `home` for the project itself,
 *   or a path that starts with `/`, used as it is.
 * @returns The absolute URL.
 * @throws A `TypeError` when `url` is not a valid URL.
 * @example
 * pageUrl('http://localhost:3000', '/app/virtual-lab/lab/project', 'data');
 * // 'http://localhost:3000/app/virtual-lab/lab/project/data'
 */
export function pageUrl(url: string, project: string, page: string): string {
  return new URL(pageHref(page, project), url).toString();
}

/**
 * Checks that the saved sign-in still works. It opens the project's home page and looks where the
 * browser lands: an expired sign-in redirects away from the project.
 *
 * @param page - The browser page to use.
 * @param url - The app's address.
 * @param project - The project's path.
 * @returns `true` when the browser stays on the app and inside the project.
 * @throws When the page cannot be opened, for example when the app is not running.
 */
export async function isSignedIn(page: Page, url: string, project: string): Promise<boolean> {
  await page.goto(pageUrl(url, project, HOME_PAGE), { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('load').catch(() => undefined);
  const now = new URL(page.url());
  return now.origin === new URL(url).origin && now.pathname.startsWith(project);
}

/**
 * Tracks the page's open requests, so a step can wait until the network is quiet. WebSocket,
 * event stream, media and manifest requests are not tracked.
 *
 * @param page - The browser page to watch.
 * @param stale - Time in ms after which an open request no longer counts, so a long poll does not
 *   keep the page busy.
 * @returns An object with `quiet(idle = 500, most = 15_000)`. It resolves once no request has been
 *   open for `idle` ms, or after `most` ms in any case. It never rejects. And `stop()`, which removes
 *   the page listeners; call it when the run on this page ends.
 */
export function watchNetwork(page: Page, stale = 10_000) {
  const open = new Map<Request, number>();
  const ignored = new Set(['websocket', 'eventsource', 'media', 'manifest']);
  const start = (r: Request) => {
    if (!ignored.has(r.resourceType())) open.set(r, Date.now());
  };
  const done = (r: Request) => {
    open.delete(r);
  };
  page.on('request', start);
  page.on('requestfinished', done);
  page.on('requestfailed', done);
  const busy = () => [...open.values()].some((since) => Date.now() - since < stale);
  return {
    async quiet(idle = 500, most = 15_000) {
      const end = Date.now() + most;
      let calm = Date.now();
      while (Date.now() < end) {
        if (busy()) calm = Date.now();
        if (Date.now() - calm >= idle) return;
        await new Promise((r) => setTimeout(r, 100));
      }
    },
    stop() {
      page.off('request', start);
      page.off('requestfinished', done);
      page.off('requestfailed', done);
      open.clear();
    },
  };
}

/**
 * Waits until the page looks finished, before a target is looked up or a screenshot is taken. It
 * waits for the load event, a quiet network, no loading spinner or skeleton in view (up to 20 s, then
 * it warns and goes on), a quiet network again, the fonts, and two animation frames. A spinner that is
 * off screen or covered by something else does not count.
 *
 * @param page - The browser page.
 * @param network - The watcher from `watchNetwork` for this page.
 * @throws When the page closes or navigates while it waits for the fonts.
 */
export async function settle(page: Page, network: TNetwork) {
  await page.waitForLoadState('load').catch(() => undefined);
  await network.quiet();
  await page
    .waitForFunction(
      (busy) =>
        ![...document.querySelectorAll(busy)].some((el) => {
          const box = el.getBoundingClientRect();
          if (!box.width || !box.height || box.bottom <= 0 || box.right <= 0) return false;
          if (box.top >= innerHeight || box.left >= innerWidth) return false;
          const x = Math.min(Math.max(box.x + box.width / 2, 0), innerWidth - 1);
          const y = Math.min(Math.max(box.y + box.height / 2, 0), innerHeight - 1);
          const top = document.elementFromPoint(x, y);
          return !!top && (top === el || el.contains(top));
        }),
      BUSY,
      { timeout: 20_000 }
    )
    .catch(() => console.warn('  (something still looks like it is loading: going on)'));
  await network.quiet(300, 5_000);
  await page.evaluate(
    () =>
      document.fonts.ready.then(
        () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
      ) as Promise<unknown>
  );
}
