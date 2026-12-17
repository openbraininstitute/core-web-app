import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { match } from 'ts-pattern';

import { SHOT, WalkthroughAction } from '../constants.ts';
import { describeTarget, imageUrl } from '../helpers.ts';
import { ManifestSchema } from '../schema.ts';
import {
  blockWrites,
  closeAssistant,
  pageUrl,
  SHOT_STYLE,
  settle,
  watchNetwork,
} from './browser.ts';
import { hashOf, nearlySame, toAvif } from './images.ts';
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
      await (await findTarget(page, { target: value })).click();
    })
    .with(WalkthroughAction.Point, WalkthroughAction.Highlight, () => undefined)
    .exhaustive();
}

/** Does each action in the app and takes its screenshot; requests that would change data are blocked. */
export async function runWalkthrough(
  context: BrowserContext,
  options: { id: string; spec: TWalkthroughSpec; url: string; project: string }
): Promise<TRunResult> {
  const { id, spec, url, project } = options;
  const blocked = await blockWrites(context, url);
  const page = context.pages()[0] ?? (await context.newPage());
  const network = watchNetwork(page);
  await closeAssistant(context, url);
  await page.goto(pageUrl(url, project, spec.page), { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.reload({ waitUntil: 'domcontentloaded' });

  const run: TRunResult = { shots: [], files: [], marks: [] };
  try {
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
          if (!last || !(await nearlySame(last, png))) {
            run.shots.push(png);
            run.files.push(`${s + 1}-${a + 1}.avif`);
          }
          run.marks[s].push({
            image: run.shots.length - 1,
            box,
            radius: Math.min(corner, box.w / 2, box.h / 2),
          });
          await act(page, target, action, whole);
        } catch (error) {
          await mkdir(FAILURES_DIR, { recursive: true });
          const shot = join(FAILURES_DIR, `${id}-step${s + 1}-action${a + 1}.png`);
          await page.screenshot({ path: shot }).catch(() => undefined);
          const why = error instanceof TargetError ? error.message : String(error);
          const writes = blocked.length
            ? `\n    Blocked, as a walkthrough never changes data: ${blocked.join(', ')}`
            : '';
          throw new Error(
            `${id} › ${where}\n    ${why}${writes}\n    What the page looked like: ${shot}`
          );
        }
      }
    }
  } finally {
    await context.unrouteAll({ behavior: 'ignoreErrors' });
  }
  if (blocked.length)
    console.warn(`  blocked, as a walkthrough never changes data: ${blocked.join(', ')}`);
  return run;
}

export async function readManifest(id: string): Promise<TWalkthrough | null> {
  const text = await readFile(manifestFile(id), 'utf8').catch(() => null);
  return text === null ? null : ManifestSchema.parse(JSON.parse(text));
}

export async function writeManifest(manifest: TWalkthrough) {
  const file = manifestFile(manifest.id);
  await mkdir(GENERATED_DIR, { recursive: true });
  await writeFile(`${file}.tmp`, `${JSON.stringify(manifest, null, 2)}\n`);
  await rename(`${file}.tmp`, file);
}

/** Writes the screenshots as AVIF and the manifest, keeping an old file when it looks the same. */
export async function saveRun(
  id: string,
  spec: TWalkthroughSpec,
  run: TRunResult
): Promise<TWalkthrough> {
  const dir = join(IMAGES_DIR, id);
  const fresh = join(IMAGES_DIR, `.${id}.new`);
  await rm(fresh, { recursive: true, force: true });
  await mkdir(fresh, { recursive: true });
  const images: string[] = [];
  for (const [i, png] of run.shots.entries()) {
    const file = run.files[i];
    const old = await readFile(join(dir, file)).catch(() => null);
    const bytes = old && (await nearlySame(old, png)) ? old : await toAvif(png);
    await writeFile(join(fresh, file), bytes);
    images.push(imageUrl(id, file, hashOf(bytes)));
  }
  const manifest = ManifestSchema.parse({ id, spec, shot: SHOT, images, marks: run.marks });
  await rm(dir, { recursive: true, force: true });
  await rename(fresh, dir);
  await writeManifest(manifest);
  return manifest;
}
