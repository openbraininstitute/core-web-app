// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { WALKTHROUGH } from '@/__tests__/learn/walkthroughs/fixture';
import { parseWalkthroughs, WALKTHROUGHS } from '@/features/learn/walkthroughs/content';
import { parseSpec, specIds } from '@/features/learn/walkthroughs/generator/specs';
import { shapeOf } from '@/features/learn/walkthroughs/helpers';
import mediaManifest from '@/features/media/manifest.json';

const SPECS = join(process.cwd(), 'src/features/learn/walkthroughs/specs');
const GENERATED = join(process.cwd(), 'src/features/learn/walkthroughs/generated');

describe('walkthrough manifests', () => {
  it('every manifest has its file, and was made from it as it is now', async () => {
    const ids = await specIds();
    for (const manifest of WALKTHROUGHS) {
      expect(ids, `${manifest.id}: its file in specs/ is gone`).toContain(manifest.id);
      const text = readFileSync(join(SPECS, `${manifest.id}.yaml`), 'utf8');
      const { spec } = parseSpec(manifest.id, text);
      const fix = `run pnpm walkthroughs generate ${manifest.id}`;
      expect(spec, `${manifest.id}: pnpm walkthroughs check`).toBeDefined();
      if (!spec) continue;
      expect(shapeOf(manifest.spec), `${manifest.id}: ${fix}`).toBe(shapeOf(spec));
      expect(manifest.spec, `${manifest.id}: run pnpm walkthroughs check`).toEqual(spec);
    }
  });

  it('every file in specs/ has a valid manifest in Learn', async () => {
    expect(WALKTHROUGHS.map((w) => w.id).sort()).toEqual(await specIds());
  });

  it('every screenshot is in the media manifest, and every mark is on its screenshot', () => {
    for (const file of readdirSync(GENERATED).filter((f) => f.endsWith('.json'))) {
      const { images } = JSON.parse(readFileSync(join(GENERATED, file), 'utf8'));
      for (const name of images)
        expect(mediaManifest, `${file}: run pnpm media:manifest`).toHaveProperty([name]);
    }
    for (const w of WALKTHROUGHS) {
      for (const { image, box } of w.marks.flat()) {
        expect(image).toBeLessThan(w.images.length);
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.y).toBeGreaterThanOrEqual(0);
        expect(box.x + box.w).toBeLessThanOrEqual(w.shot.w);
        expect(box.y + box.h).toBeLessThanOrEqual(w.shot.h);
      }
    }
  });

  it('leaves out a broken manifest instead of breaking the page, A to Z otherwise', () => {
    const second = { ...WALKTHROUGH, id: 'aaa', spec: { ...WALKTHROUGH.spec, title: 'Aaa' } };
    const list = parseWalkthroughs({
      'b.json': { default: WALKTHROUGH },
      'a.json': second,
      'c.json': { id: 1 },
    });
    expect(list.map((w) => w.id)).toEqual(['aaa', WALKTHROUGH.id]);
  });

  it('leaves out a manifest with an image the media manifest does not list', () => {
    const missing = {
      ...WALKTHROUGH,
      id: 'aaa',
      images: WALKTHROUGH.images.with(0, 'learn/walkthroughs/aaa/missing.avif'),
    };
    const list = parseWalkthroughs({ 'a.json': missing, 'b.json': WALKTHROUGH });
    expect(list.map((w) => w.id)).toEqual([WALKTHROUGH.id]);
  });

  it('refuses marks that do not match the steps', () => {
    const marks = WALKTHROUGH.marks.slice(1);
    expect(parseWalkthroughs({ 'x.json': { ...WALKTHROUGH, marks } })).toEqual([]);
  });
});
