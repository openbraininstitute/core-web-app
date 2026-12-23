import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

import { expect, it } from 'vitest';

import { MEDIA_LOCAL_PATH } from '@/features/media/constants';
import mediaManifest from '@/features/media/manifest.json';

import manifest from './media-manifest.json';

it('serves every migrated media URL from a complete local file', () => {
  const moved = manifest.assets.filter((asset) => 'local' in asset);
  expect(moved.length).toBeGreaterThan(0);
  for (const asset of moved) {
    if (!('local' in asset) || typeof asset.local !== 'string') continue;
    const file = join(process.cwd(), 'public', asset.local);
    expect(existsSync(file), asset.local).toBe(true);
    expect(statSync(file).size, asset.local).toBe(asset.bytes);
  }
});

it('uses only media files the media manifest lists in the public content snapshots', () => {
  const check = (value: unknown) => {
    if (typeof value === 'string' && value.startsWith(`${MEDIA_LOCAL_PATH}/`)) {
      expect(value.slice(MEDIA_LOCAL_PATH.length + 1) in mediaManifest, value).toBe(true);
    } else if (Array.isArray(value)) {
      value.forEach(check);
    } else if (value && typeof value === 'object') {
      Object.values(value).forEach(check);
    }
  };
  for (const file of ['pages', 'features', 'metadata', 'pricing', 'widgets', 'shared']) {
    check(
      JSON.parse(readFileSync(join(process.cwd(), `src/content/website/${file}.json`), 'utf8'))
    );
  }
});
