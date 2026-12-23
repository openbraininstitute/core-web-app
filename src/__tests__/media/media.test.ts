import { mkdirSync, mkdtempSync, readFileSync, truncateSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { MEDIA_ORIGIN, MEDIA_PREVIEW_FOLDER, MediaSource } from '@/features/media/constants';
import { buildMediaUrl, mediaPathUrl, mediaUrl, withMediaUrls } from '@/features/media/helpers';
import manifest from '@/features/media/manifest.json';

import generateConfig from '../../../next.config';
import {
  buildManifest,
  copyHashedFile,
  MEDIA_DIR,
  PREVIEW_FOLDER,
} from '../../../scripts/media/sync.mjs';

function folderWith(files: Record<string, string>) {
  const folder = mkdtempSync(join(tmpdir(), 'media-'));
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(join(folder, name, '..'), { recursive: true });
    writeFileSync(join(folder, name), content);
  }
  return folder;
}

describe('buildManifest', () => {
  it('maps each file path to the first 16 hex characters of its sha256', () => {
    const folder = folderWith({ 'learn/b.png': 'b', 'a.avif': 'a' });

    expect(buildManifest(folder)).toEqual({
      'a.avif': 'ca978112ca1bbdca',
      'learn/b.png': '3e23e8160039594a',
    });
  });

  it('lists the files in the same order on every machine', () => {
    const folder = folderWith({ 'b.png': 'b', 'a/z.png': 'z', 'a.avif': 'a' });

    expect(Object.keys(buildManifest(folder))).toEqual(['a.avif', 'a/z.png', 'b.png']);
  });

  it('skips dot files and dot folders', () => {
    expect(buildManifest(folderWith({ '.DS_Store': 'x', '.a.new/b.avif': 'b' }))).toEqual({});
  });

  it('returns nothing for a folder that does not exist', () => {
    expect(buildManifest(join(tmpdir(), 'media-missing'))).toEqual({});
  });

  it('refuses a name with capitals or spaces', () => {
    expect(() => buildManifest(folderWith({ 'Hero Image.png': 'x' }))).toThrow(/lowercase/);
  });

  it('refuses an extension that has no content type', () => {
    expect(() => buildManifest(folderWith({ 'tool.exe': 'x' }))).toThrow(/ContentType/);
  });

  it('refuses a file larger than 20 MB', () => {
    const folder = folderWith({ 'big.mp4': '' });
    truncateSync(join(folder, 'big.mp4'), 20 * 1024 * 1024 + 1);

    expect(() => buildManifest(folder)).toThrow(/20 MB/);
  });
});

describe('copyHashedFile', () => {
  it('copies the bytes that were hashed, which a later edit does not change', () => {
    const folder = folderWith({ 'a.avif': 'a' });
    const path = join(folder, 'a.avif');

    const copy = copyHashedFile(path, 'ca978112ca1bbdca', folderWith({}));
    writeFileSync(path, 'edited');

    expect(readFileSync(copy, 'utf8')).toBe('a');
  });

  it('refuses a file edited after it was hashed', () => {
    const path = join(folderWith({ 'a.avif': 'edited' }), 'a.avif');

    expect(() => copyHashedFile(path, 'ca978112ca1bbdca', folderWith({}))).toThrow(/changed/);
  });
});

describe('the committed manifest', () => {
  it('matches public/media: run `pnpm media:manifest` after you add or change a file', () => {
    expect(manifest).toEqual(buildManifest(MEDIA_DIR));
  });
});

describe('buildMediaUrl', () => {
  it('points to the local file in development', () => {
    expect(buildMediaUrl('learn/b.png', '3e23e8160039594a', MediaSource.Local)).toBe(
      '/media/learn/b.png'
    );
  });

  it('points to the preview folder in a preview build', () => {
    expect(buildMediaUrl('learn/b.png', '3e23e8160039594a', MediaSource.Preview)).toBe(
      'https://media.openbraininstitute.org/preview/3e23e8160039594a/learn/b.png'
    );
  });

  it('points to the CDN root copy named by its hash elsewhere', () => {
    expect(buildMediaUrl('learn/b.png', '3e23e8160039594a', MediaSource.Production)).toBe(
      'https://media.openbraininstitute.org/3e23e8160039594a/learn/b.png'
    );
  });

  it('uses the folder the upload script writes to', () => {
    expect(MEDIA_PREVIEW_FOLDER).toBe(PREVIEW_FOLDER);
  });
});

describe('mediaUrl', () => {
  it('refuses a name that manifest.json does not list', () => {
    expect(() => mediaUrl('learn/missing.png' as never)).toThrow(/manifest\.json/);
  });
});

describe('next/image', () => {
  it('accepts the CDN host', () => {
    const hosts = generateConfig().images?.remotePatterns?.map((pattern) => pattern.hostname);

    expect(hosts).toContain(new URL(MEDIA_ORIGIN).hostname);
  });

  it('reads the CDN root outside an Amplify preview build', () => {
    expect(generateConfig().env?.MEDIA_SOURCE).toBe(MediaSource.Production);
  });
});

describe('mediaPathUrl', () => {
  const name = Object.keys(manifest)[0];

  it('turns a /media/ path into the URL of the file', () => {
    expect(mediaPathUrl(`/media/${name}`)).toBe(mediaUrl(name as keyof typeof manifest));
  });

  it('leaves other paths and URLs as they are', () => {
    expect(mediaPathUrl('/images/obi_logo.svg')).toBe('/images/obi_logo.svg');
    expect(mediaPathUrl('https://example.org/a.png')).toBe('https://example.org/a.png');
  });

  it('throws for a /media/ path the manifest does not list', () => {
    expect(() => mediaPathUrl('/media/not/there.png')).toThrow('not/there.png is not in');
  });
});

describe('withMediaUrls', () => {
  it('replaces /media/ strings at any depth and keeps everything else', () => {
    const name = Object.keys(manifest)[0];
    const content = { title: 'A', count: 2, empty: null, items: [{ imageURL: `/media/${name}` }] };

    expect(withMediaUrls(content)).toEqual({
      ...content,
      items: [{ imageURL: mediaUrl(name as keyof typeof manifest) }],
    });
  });
});
