import { existsSync } from 'node:fs';
import { readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

import { z } from 'zod';

import { writeManifest as writeMediaManifest } from '../../../../../scripts/media/sync.mjs';
import { WALKTHROUGH_ID } from '../constants.ts';
import { shapeOf } from '../helpers.ts';
import { SpecSchema } from '../schema.ts';
import {
  blockWrites,
  forgetSpeciesChoice,
  isSignedIn,
  openBrowser,
  PROJECT_PATH,
  pageUrl,
  readSettings,
  writeSettings,
} from './browser.ts';
import { DEFAULT_URL, GENERATED_DIR, SPECS_DIR, specFile } from './paths.ts';
import { pick } from './picker.ts';
import { readManifest, runWalkthrough, saveRun, writeManifest } from './run.ts';
import { readSpec, specIds } from './specs.ts';

import type { TSpecRead } from '../types.ts';

const HELP = `Walkthroughs: write one file, and the app makes the screenshots.

  pnpm walkthroughs new <name>        start a walkthrough file: specs/<name>.yaml
  pnpm walkthroughs login             sign in once (a browser window opens), and choose the project
  pnpm walkthroughs pick              open the app and point at things to get their "target:" line
  pnpm walkthroughs check [name...]   check the files; copy changed words in without a browser
  pnpm walkthroughs generate [name...] make the screenshots (all walkthroughs when no name)

Options:
  --url <address>   the app to use (default ${DEFAULT_URL}); each address keeps its own sign-in
  --show            watch the browser while it generates
  --page <page>     where "pick" opens, such as data or workflows

The how-to: src/features/learn/walkthroughs/README.md`;

const TEMPLATE = (title: string) => `# yaml-language-server: $schema=./schema.json
# How to write this file: src/features/learn/walkthroughs/README.md
title: ${title}
description: What the reader learns, in one sentence.
page: data
steps:
  - title: Open Data
    actions:
      - action: click
        target: Data
        title: Open Data
        description: |
          Click **Data** in the bar at the top.
`;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    url: { type: 'string' },
    show: { type: 'boolean', default: false },
    page: { type: 'string' },
    help: { type: 'boolean', short: 'h' },
  },
});
const [command = 'help', ...names] = positionals;
const url = values.url ?? DEFAULT_URL;

const fail = (message: string): never => {
  console.error(`\n✗ ${message}`);
  process.exit(1);
};

async function readAll(): Promise<TSpecRead[]> {
  const reads = await Promise.all((names.length ? names : await specIds()).map(readSpec));
  const bad = reads.filter((read) => read.errors.length);
  for (const read of bad) console.error(`\n✗ specs/${read.id}.yaml\n  ${read.errors.join('\n  ')}`);
  if (bad.length) fail(`${bad.length} file(s) to fix first.`);
  return reads;
}

async function project(): Promise<string> {
  const { project: path } = await readSettings(url);
  return (
    path ??
    fail(
      `Not signed in to ${url} yet. Run: pnpm walkthroughs login${values.url ? ` --url ${url}` : ''}`
    )
  );
}

async function create() {
  const [id] = names;
  if (!id || !WALKTHROUGH_ID.test(id))
    fail(
      'Give the walkthrough a name: lower-case words with hyphens, like: pnpm walkthroughs new browse-data'
    );
  if (existsSync(specFile(id))) fail(`specs/${id}.yaml is already there.`);
  const title = id.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
  await writeFile(specFile(id), TEMPLATE(title));
  console.log(`✓ Made specs/${id}.yaml. Write its steps, then: pnpm walkthroughs generate ${id}`);
}

async function check() {
  const schema = z.toJSONSchema(SpecSchema, { io: 'input', unrepresentable: 'any' });
  await writeFile(join(SPECS_DIR, 'schema.json'), `${JSON.stringify(schema, null, 2)}\n`);
  let behind = 0;
  for (const { id, spec } of await readAll()) {
    if (!spec) continue;
    const manifest = await readManifest(id).catch((error: unknown) =>
      error instanceof Error ? error : new Error(String(error))
    );
    if (manifest instanceof Error) {
      behind++;
      console.log(
        `• ${id}: generated/${id}.json is broken (${manifest.message}), run: pnpm walkthroughs generate ${id}`
      );
      continue;
    }
    const fresh = manifest && shapeOf(manifest.spec) === shapeOf(spec);
    if (!fresh) {
      behind++;
      const why = manifest ? 'its steps changed' : 'not generated yet';
      console.log(`• ${id}: ${why}, run: pnpm walkthroughs generate ${id}`);
      continue;
    }
    if (JSON.stringify(manifest.spec) === JSON.stringify(spec)) {
      console.log(`✓ ${id}`);
      continue;
    }
    await writeManifest({ ...manifest, spec });
    console.log(`✓ ${id}: words updated (no new screenshots needed)`);
  }
  const specs = new Set(await specIds());
  for (const file of await readdir(GENERATED_DIR).catch(() => []))
    if (file.endsWith('.json') && !specs.has(file.slice(0, -5)))
      console.log(
        `• generated/${file} has no file in specs/: delete it and its images if it is gone.`
      );
  if (behind) process.exit(1);
}

async function login() {
  const context = await openBrowser(url, true);
  const page = context.pages()[0] ?? (await context.newPage());
  let closed = false;
  context.on('close', () => {
    closed = true;
  });
  await page.goto(new URL('/app', url).toString());
  console.log(`A browser window is open on ${url}.
  1. Sign in (GitHub, Google or Microsoft), as you always do.
  2. Open the project the walkthroughs should run in. Its lab name, project name and credits
     show in the screenshots, so use a project made for walkthroughs.
  3. Close the window.
Waiting (up to 15 minutes)…`);
  const origin = new URL(url).origin;
  let path: string | undefined;
  let elsewhere: string | undefined;
  const end = Date.now() + 15 * 60_000;
  while (!closed && Date.now() < end) {
    const pages = context.pages();
    if (!pages.length) break;
    for (const open of pages) {
      const now = new URL(open.url());
      const project = PROJECT_PATH.exec(now.pathname)?.[0];
      if (!project) continue;
      if (now.origin === origin) path = project;
      else elsewhere = now.origin;
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  if (!closed) await context.close().catch(() => undefined);
  if (!path)
    fail(
      elsewhere
        ? `Sign-in sent you to ${elsewhere}, not ${origin}. Start the app with NEXTAUTH_URL=${origin} and run login again.`
        : 'No project was opened. Run login again.'
    );
  await writeSettings(url, { project: path });
  console.log(`✓ Signed in. Walkthroughs will run in ${path}.`);
}

async function generate() {
  const reads = await readAll();
  const path = await project();
  const context = await openBrowser(url, values.show ?? false);
  const problems: string[] = [];
  let expired = false;
  try {
    const blocked = await blockWrites(context, url);
    await forgetSpeciesChoice(context);
    expired = !(await isSignedIn(context.pages()[0] ?? (await context.newPage()), url, path));
    if (blocked.length) console.warn(`blocked while checking the sign-in: ${blocked.join(', ')}`);
    for (const { id, spec } of expired ? [] : reads) {
      if (!spec) continue;
      console.log(`\n▶ ${id}`);
      try {
        const run = await runWalkthrough(context, { id, spec, url, project: path, blocked });
        const manifest = await saveRun(id, spec, run);
        console.log(`✓ ${id}: ${manifest.images.length} screenshots`);
      } catch (error) {
        problems.push(error instanceof Error ? error.message : String(error));
        console.error(`✗ ${problems.at(-1)}\n  Nothing of ${id} was changed.`);
      }
    }
  } finally {
    await context.unrouteAll({ behavior: 'ignoreErrors' });
    await context.close();
  }
  writeMediaManifest();
  if (expired)
    fail(
      `The sign-in to ${url} has run out. Run: pnpm walkthroughs login${values.url ? ` --url ${url}` : ''}`
    );
  if (problems.length) fail(`${problems.length} walkthrough(s) failed: see above.`);
}

async function picker() {
  const path = await project();
  const context = await openBrowser(url, true);
  await pick(context, pageUrl(url, path, values.page ?? ''));
}

const COMMANDS: Record<string, () => Promise<void>> = {
  new: create,
  check,
  login,
  generate,
  pick: picker,
  help: async () => console.log(HELP),
};

const run = values.help ? COMMANDS.help : COMMANDS[command];
if (!run) fail(`No command "${command}".\n\n${HELP}`);
run().catch((error: unknown) => fail(error instanceof Error ? error.message : String(error)));
