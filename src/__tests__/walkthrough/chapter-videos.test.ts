import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, it } from 'vitest';

const FOLDER = 'src/ui/segments/project/brains-walkthrough';

it('loads every walkthrough film with CORS so the tile canvas can draw it from the media domain', () => {
  const videos = readdirSync(FOLDER)
    .filter((name) => name.endsWith('.tsx') && !name.endsWith('.test.tsx'))
    .flatMap((name) =>
      [...readFileSync(join(FOLDER, name), 'utf8').matchAll(/<video\b[^>]*>/g)].map(
        ([tag]) => [name, tag] as const
      )
    );

  expect(videos.length).toBeGreaterThan(0);
  for (const [name, tag] of videos) {
    expect(tag, name).toContain('crossOrigin="anonymous"');
  }
});
