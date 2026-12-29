import { describe, expect, it } from 'vitest';

import { isProjectPath, parseInternalUrl } from '@/utils/path';

const toPath = (url: URL | null) => url && `${url.pathname}${url.search}${url.hash}`;

describe('parseInternalUrl', () => {
  it('keeps a same-origin path with its query and hash', () => {
    expect(toPath(parseInternalUrl('/app/virtual-lab/a/b/data?scope=public#top'))).toBe(
      '/app/virtual-lab/a/b/data?scope=public#top'
    );
  });

  it.each([
    undefined,
    null,
    '',
    'app/virtual-lab',
    'https://evil.example/app',
    'javascript:alert(1)',
    '//evil.example/app',
    '/\\evil.example/app',
    '/\t/evil.example/app',
  ])('rejects %j', (value) => {
    expect(parseInternalUrl(value)).toBeNull();
  });
});

describe('isProjectPath', () => {
  const ROOT = '/app/virtual-lab';

  it.each([
    `${ROOT}/lab/project`,
    `${ROOT}/lab/project/`,
    `${ROOT}/lab/project/data/browse`,
  ])('is true for %s', (path) => {
    expect(isProjectPath(path, ROOT)).toBe(true);
  });

  it.each([
    '/',
    '/news/a',
    '/app/admin/projects/id',
    ROOT,
    `${ROOT}/sync`,
    `${ROOT}/forbidden`,
  ])('is false for %s', (path) => {
    expect(isProjectPath(path, ROOT)).toBe(false);
  });
});
