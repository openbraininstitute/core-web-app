import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { match } from 'ts-pattern';

import { SHOT, WalkthroughAction } from '../constants.ts';
import { describeTarget, imageName, shapeOf } from '../helpers.ts';
import { ManifestSchema } from '../schema.ts';
import { closeAssistant, pageUrl, SHOT_STYLE, settle, watchNetwork } from './browser.ts';
import { nearlySame, toAvif } from './images.ts';
import { FAILURES_DIR, GENERATED_DIR, IMAGES_DIR, manifestFile } from './paths.ts';
import { findTarget, TargetError } from './targets.ts';

import type { BrowserContext, Locator, Page } from 'playwright';
import type {
  TRunResult,
  TWalkthrough,
  TWalkthroughActionSpec,
  TWalkthroughBox,
  TWalkthroughSpec,
} from '../types.ts';

const SPOT = 44;
const LEAVES_PAGE_AS_IS = new Set<string>([WalkthroughAction.Point, WalkthroughAction.Highlight]);

function clip(box: TWalkthroughBox): TWalkthroughBox | null {
  const x = Math.max(0, Math.round(box.x));
  const y = Math.max(0, Math.round(box.y));
  const w = Math.min(SHOT.w, Math.round(box.x + box.w)) - x;
  const h = Math.min(SHOT.h, Math.round(box.y + box.h)) - y;
  if (w <= 0 || h <= 0) return null;
  return { x, y, w, h };
}

function spotOf(box: TWalkthroughBox, at: { x: number; y: number }): TWalkthroughBox {
  return {
    x: box.x + at.x * box.w - SPOT / 2,
    y: box.y + at.y * box.h - SPOT / 2,
    w: SPOT,
    h: SPOT,
  };
}

async function act(
  page: Page,
  target: Locator,
  action: TWalkthroughActionSpec,
  box: TWalkthroughBox
) {
  const value = String(action.value ?? '');
  const position = action.at && { x: action.at.x * box.w, y: action.at.y * box.h };
  await match(action.action)
    .with(WalkthroughAction.Click, () => target.click(position ? { position } : undefined))
    .with(WalkthroughAction.Type, async () => {
      const filled = await target.fill(value).then(
        () => true,
        () => false
      );
      if (filled) return;
      await target.click();
      await page.keyboard.press('ControlOrMeta+A');
      await page.keyboard.type(value);
    })
    .with(WalkthroughAction.Choose, async () => {
      if ((await target.evaluate((el) => el.tagName)) === 'SELECT') {
        await target.selectOption({ label: value });
        return;
      }
      await target.click();
      const option = page
        .getByRole('option', { name: value, exact: true })
        .filter({ visible: true });
      const listed = await option
        .first()
        .waitFor({ timeout: 2_000 })
        .then(
          () => true,
          () => false
        );
      await (listed ? option.first() : await findTarget(page, { target: value })).click();
    })
    .with(WalkthroughAction.Point, WalkthroughAction.Highlight, () => undefined)
    .exhaustive();
}

/**
 * Plays a walkthrough spec in the app and takes its screenshots, for `pnpm walkthroughs generate`.
 * It opens the spec's page, clears localStorage and sessionStorage, and reloads. For each action it
 * waits for the page to settle, finds the target, takes a PNG screenshot, records the mark's box, then
 * does the action. A screenshot that looks the same as the one before is not kept: the mark points at the
 * earlier one. The caller blocks requests that could change data with `blockWrites` before it opens
 * any page; the ones blocked during this run are listed at the end.
 * @param context - The signed-in browser context, from `openBrowser`, already guarded by `blockWrites`.
 * @param options.blocked - The list that `blockWrites` fills.
 * @param options.id - The walkthrough id, for messages and the failure screenshot's name.
 * @param options.spec - The walkthrough spec to play.
 * @param options.url - The app's address, such as `http://localhost:3000`.
 * @param options.project - The project path to run in (`/app/virtual-lab/<lab>/<project>`).
 * @returns The PNG screenshots, their file names (`<step>-<action>.avif`, from 1) and each step's marks.
 * @throws Error when an action fails. The message names the walkthrough, step and action, says why, lists
 * the blocked requests and gives the path of a screenshot of the page in the failures folder.
 * @throws When Playwright cannot open or reload the start page, before the first action.
 */
export async function runWalkthrough(
  context: BrowserContext,
  options: { id: string; spec: TWalkthroughSpec; url: string; project: string; blocked: string[] }
): Promise<TRunResult> {
  const { id, spec, url, project } = options;
  const from = options.blocked.length;
  const blocked = () => options.blocked.slice(from);
  const page = context.pages()[0] ?? (await context.newPage());
  const network = watchNetwork(page);
  const run: TRunResult = { shots: [], files: [], marks: [] };
  try {
    await closeAssistant(context, url);
    await page.goto(pageUrl(url, project, spec.page), { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => {
      localStorage.clear();
      sessionStorage.clear();
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    let unchanged = false;
    for (const [s, step] of spec.steps.entries()) {
      run.marks.push([]);
      for (const [a, action] of step.actions.entries()) {
        const where = `step ${s + 1}${step.title ? ` "${step.title}"` : ''} › action ${a + 1} (${action.action} ${describeTarget(action.target)})`;
        console.log(`  ${where}`);
        try {
          await page.mouse.move(SHOT.w / 2, 1);
          await settle(page, network);
          const target = await findTarget(page, action);
          await target.scrollIntoViewIfNeeded().catch(() => undefined);
          await settle(page, network);
          const found = await target.boundingBox();
          const whole = found && { x: found.x, y: found.y, w: found.width, h: found.height };
          const box = whole && clip(action.at ? spotOf(whole, action.at) : whole);
          if (!whole || !box)
            throw new TargetError('it is found, but not in the window: is it hidden?');
          const corner = action.at
            ? SPOT / 2
            : await target.evaluate(
                (el) => Number.parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0
              );
          const png = await page.screenshot({
            type: 'png',
            animations: 'disabled',
            caret: 'hide',
            style: SHOT_STYLE,
          });
          const last = run.shots.at(-1);
          if (!last || !unchanged || !(await nearlySame(last, png))) {
            run.shots.push(png);
            run.files.push(`${s + 1}-${a + 1}.avif`);
          }
          run.marks[s].push({
            image: run.shots.length - 1,
            box,
            radius: Math.min(corner, box.w / 2, box.h / 2),
          });
          await act(page, target, action, whole);
          unchanged = LEAVES_PAGE_AS_IS.has(action.action);
        } catch (error) {
          await mkdir(FAILURES_DIR, { recursive: true });
          const shot = join(FAILURES_DIR, `${id}-step${s + 1}-action${a + 1}.png`);
          await page.screenshot({ path: shot }).catch(() => undefined);
          const why = error instanceof TargetError ? error.message : String(error);
          const writes = blocked().length
            ? `\n    Blocked, as a walkthrough never changes data: ${blocked().join(', ')}`
            : '';
          throw new Error(
            `${id} › ${where}\n    ${why}${writes}\n    What the page looked like: ${shot}`
          );
        }
      }
    }
  } finally {
    network.stop();
  }
  if (blocked().length)
    console.warn(`  blocked, as a walkthrough never changes data: ${blocked().join(', ')}`);
  return run;
}

/**
 * Reads and checks `generated/<id>.json`, the manifest the last run wrote.
 * @param id - The walkthrough id.
 * @returns The manifest, or null when the file cannot be read (it has not been generated yet).
 * @throws SyntaxError when the file is not valid JSON.
 * @throws ZodError when the file does not match `ManifestSchema`.
 */
export async function readManifest(id: string): Promise<TWalkthrough | null> {
  const text = await readFile(manifestFile(id), 'utf8').catch(() => null);
  return text === null ? null : ManifestSchema.parse(JSON.parse(text));
}

/**
 * Writes a manifest to `generated/<id>.json` as formatted JSON. It writes a `.tmp` file first and renames
 * it, so a crash never leaves half a file.
 * @param manifest - The manifest to write; its `id` names the file.
 * @throws When the folder or the file cannot be written.
 */
export async function writeManifest(manifest: TWalkthrough) {
  const file = manifestFile(manifest.id);
  await mkdir(GENERATED_DIR, { recursive: true });
  await writeFile(`${file}.tmp`, `${JSON.stringify(manifest, null, 2)}\n`);
  await rename(`${file}.tmp`, file);
}

/**
 * Saves a finished run: the screenshots as AVIF in `public/media/learn/walkthroughs/<id>/` and the
 * manifest in `generated/<id>.json`. When the spec's actions are the same as in the last manifest, a
 * screenshot that looks nearly the same as the old file keeps the old bytes, so git sees no change.
 * After an action changes (a typed value, say), every screenshot is written again, so a small change
 * in the page is never hidden. The manifest lists each image by its media name. The images go to a
 * `.<id>.new` folder first, which replaces the old folder once the manifest is valid, and is removed
 * when anything fails. `pnpm media:manifest` skips it even when a stopped run leaves it behind.
 * @param id - The walkthrough id.
 * @param spec - The spec the run played.
 * @param run - The result of {@link runWalkthrough}.
 * @returns The manifest it wrote.
 * @throws ZodError when the manifest does not match `ManifestSchema`; the old images and manifest stay.
 * @throws When an image cannot be converted, or a file or folder cannot be written.
 */
export async function saveRun(
  id: string,
  spec: TWalkthroughSpec,
  run: TRunResult
): Promise<TWalkthrough> {
  const dir = join(IMAGES_DIR, id);
  const fresh = join(IMAGES_DIR, `.${id}.new`);
  await rm(fresh, { recursive: true, force: true });
  await mkdir(fresh, { recursive: true });
  const before = await readManifest(id).catch(() => null);
  const sameActions = before !== null && shapeOf(before.spec) === shapeOf(spec);
  try {
    const images: string[] = [];
    for (const [i, png] of run.shots.entries()) {
      const file = run.files[i];
      const old = sameActions ? await readFile(join(dir, file)).catch(() => null) : null;
      const bytes = old && (await nearlySame(old, png)) ? old : await toAvif(png);
      await writeFile(join(fresh, file), bytes);
      images.push(imageName(id, file));
    }
    const manifest = ManifestSchema.parse({ id, spec, shot: SHOT, images, marks: run.marks });
    await rm(dir, { recursive: true, force: true });
    await rename(fresh, dir);
    await writeManifest(manifest);
    return manifest;
  } finally {
    await rm(fresh, { recursive: true, force: true });
  }
}
