// @vitest-environment node
import { readFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';

import sharp from 'sharp';
import { afterAll, describe, expect, it, vi } from 'vitest';

import { WALKTHROUGH } from '@/__tests__/learn/walkthroughs/fixture';
import { saveRun } from '@/features/learn/walkthroughs/generator/run';

import type { TWalkthroughSpec } from '@/features/learn/walkthroughs/types';

const dirs = vi.hoisted(() => {
  const { mkdtempSync: make } = require('node:fs') as typeof import('node:fs');
  const { join: joinPath } = require('node:path') as typeof import('node:path');
  const { tmpdir: temp } = require('node:os') as typeof import('node:os');
  const root = make(joinPath(temp(), 'walkthrough-save-'));
  return { root, images: joinPath(root, 'images'), generated: joinPath(root, 'generated') };
});

vi.mock('@/features/learn/walkthroughs/generator/paths', async (original) => ({
  ...(await original<typeof import('@/features/learn/walkthroughs/generator/paths')>()),
  IMAGES_DIR: dirs.images,
  GENERATED_DIR: dirs.generated,
  manifestFile: (id: string) => join(dirs.generated, `${id}.json`),
}));

const ID = 'save-run-test';
const FILES = ['1-1.avif', '2-1.avif', '2-3.avif'];

function screenshot(shade: number, dot = false) {
  const pixels = Buffer.alloc(400 * 200 * 3, shade);
  if (dot)
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++)
        pixels.fill(255 - shade, (y * 400 + x) * 3, (y * 400 + x) * 3 + 3);
  return sharp(pixels, { raw: { width: 400, height: 200, channels: 3 } })
    .png()
    .toBuffer();
}

async function save(spec: TWalkthroughSpec, dot: boolean) {
  const shots = await Promise.all([40, 120, 200].map((shade) => screenshot(shade, dot)));
  await saveRun(ID, spec, { shots, files: FILES, marks: WALKTHROUGH.marks });
  return FILES.map((file) => readFileSync(join(dirs.images, ID, file)));
}

describe('saveRun', () => {
  afterAll(() => rm(dirs.root, { recursive: true, force: true }));

  it('keeps the old files for a nearly same screenshot only while the actions stay the same', async () => {
    const first = await save(WALKTHROUGH.spec, false);

    const kept = await save({ ...WALKTHROUGH.spec, title: 'Words only' }, true);
    expect(kept).toEqual(first);

    const [open, search, ...rest] = WALKTHROUGH.spec.steps;
    const typed = {
      ...search,
      actions: search.actions.map((action) =>
        action.action === 'type' ? { ...action, value: 'interneuron' } : action
      ),
    };
    const rewritten = await save({ ...WALKTHROUGH.spec, steps: [open, typed, ...rest] }, true);
    expect(rewritten.every((bytes, i) => !bytes.equals(first[i]))).toBe(true);
  });
});
