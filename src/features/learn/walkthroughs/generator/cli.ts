/**
 * The `pnpm walkthroughs` command line. It drives the app in a browser to make the walkthrough
 * screenshots and manifests.
 *
 * Commands:
 * - `new <name>`: writes a starter spec file, `specs/<name>.yaml`.
 * - `login`: opens a browser to sign in, then saves the project the user opens.
 * - `pick`: opens the app to point at elements and copy their `target:` line.
 * - `check [name...]`: checks the spec files, writes `specs/schema.json`, and copies changed words
 *   into the manifests without a browser.
 * - `generate [name...]`: takes the screenshots and writes the manifests (all walkthroughs when no
 *   name is given).
 * - `help`: prints the commands. It is also the default.
 *
 * Options: `--url <address>` (default `http://localhost:3000`), `--show` to watch `generate`,
 * `--page <page>` for where `pick` opens, and `--help` / `-h`.
 * A command exits with code 1 when it fails, and `check` also when a walkthrough needs `generate`.
 *
 * How to write a walkthrough: `src/features/learn/walkthroughs/README.md`.
 */
import { existsSync } from 'node:fs';
import { readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

import { z } from 'zod';

import { WALKTHROUGH_ID } from '../constants.ts';
import { shapeOf } from '../helpers.ts';
import { SpecSchema } from '../schema.ts';
import {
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

/** The starter spec file that `new` writes, with the walkthrough's title. */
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

/** Prints the message as an error and exits with code 1. */
const fail = (message: string): never => {
  console.error(`\n✗ ${message}`);
  process.exit(1);
};

/** Reads the named spec files, or all of them; prints every problem and exits when a file has one. */
async function readAll(): Promise<TSpecRead[]> {
  const reads = await Promise.all((names.length ? names : await specIds()).map(readSpec));
  const bad = reads.filter((read) => read.errors.length);
  for (const read of bad) console.error(`\n✗ specs/${read.id}.yaml\n  ${read.errors.join('\n  ')}`);
  if (bad.length) fail(`${bad.length} file(s) to fix first.`);
  return reads;
}

/** Returns the project path saved by `login` for this address, or exits when there is none. */
async function project(): Promise<string> {
  const { project: path } = await readSettings(url);
  return (
    path ??
    fail(
      `Not signed in to ${url} yet. Run: pnpm walkthroughs login${values.url ? ` --url ${url}` : ''}`
    )
  );
}

/** `new`: writes a starter spec file for a new walkthrough name. */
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

/** `check`: writes the JSON schema, checks the specs and copies word-only changes into the manifests. */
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

/** `login`: opens a browser and saves the first project the user opens, waiting up to 15 minutes. */
async function login() {
  const context = await openBrowser(url, true);
  const page = context.pages()[0] ?? (await context.newPage());
  await page.goto(new URL('/app', url).toString());
  console.log(`A browser window is open on ${url}.
  1. Sign in (GitHub, Google or Microsoft), as you always do.
  2. Open the project the walkthroughs should run in.
Waiting (up to 15 minutes)…`);
  const end = Date.now() + 15 * 60_000;
  while (Date.now() < end) {
    for (const open of context.pages()) {
      const now = new URL(open.url());
      const path = PROJECT_PATH.exec(now.pathname)?.[0];
      if (path && now.origin === new URL(url).origin) {
        await writeSettings(url, { project: path });
        await context.close();
        console.log(`✓ Signed in. Walkthroughs will run in ${path}.`);
        return;
      }
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  await context.close();
  fail('Gave up waiting. Run login again.');
}

/** `generate`: runs each walkthrough in the browser and saves its screenshots and manifest. */
async function generate() {
  const reads = await readAll();
  const path = await project();
  const context = await openBrowser(url, values.show ?? false);
  const problems: string[] = [];
  let expired = false;
  try {
    expired = !(await isSignedIn(context.pages()[0] ?? (await context.newPage()), url, path));
    for (const { id, spec } of expired ? [] : reads) {
      if (!spec) continue;
      console.log(`\n▶ ${id}`);
      try {
        const run = await runWalkthrough(context, { id, spec, url, project: path });
        const manifest = await saveRun(id, spec, run);
        console.log(`✓ ${id}: ${manifest.images.length} screenshots`);
      } catch (error) {
        problems.push(error instanceof Error ? error.message : String(error));
        console.error(`✗ ${problems.at(-1)}\n  Nothing of ${id} was changed.`);
      }
    }
  } finally {
    await context.close();
  }
  if (expired)
    fail(
      `The sign-in to ${url} has run out. Run: pnpm walkthroughs login${values.url ? ` --url ${url}` : ''}`
    );
  if (problems.length) fail(`${problems.length} walkthrough(s) failed: see above.`);
}

/** `pick`: opens the app on a page of the project to pick targets. */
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
