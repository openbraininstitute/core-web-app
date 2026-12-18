import { expect, test } from 'vitest';

import { PageKind } from '@/api/logbook/types';
import { NEAR_MAX, WARM_KEEP_MS, WARM_PAGES } from '@/features/logbook/constants';
import {
  capNear,
  closeArtifact,
  coolPage,
  EMPTY_STACK,
  keepMsOf,
  nearStack,
  openArtifact,
  previewArtifact,
  sectionsOf,
  showPages,
} from '@/features/logbook/log/page-stack';

import type { IPage } from '@/api/logbook/types';

const page = (id: string, kind: IPage['kind'] = PageKind.Section): IPage => ({
  id,
  researchId: 'log',
  kind,
  title: id,
  position: 0,
  version: 1,
  editedAt: '2026-12-04T12:00:00Z',
  editedBy: null,
});
const main = page('main', PageKind.Main);
const a = page('a');
const b = page('b');
const c = page('c');

test('pages near the screen go first; the others keep the order they were near in', () => {
  const first = nearStack(EMPTY_STACK, ['main', 'a']);
  expect(first.live).toEqual(['main', 'a']);
  const later = nearStack(first, ['b']);
  expect(later.live).toEqual(['b', 'main', 'a']);
  expect(nearStack(later, ['b'])).toBe(later);
});

test('near and active pages stay; the most recent pages away stay warm; older ones go once saved', () => {
  const stack = { ...EMPTY_STACK, live: ['c', 'b', 'a', 'main'] };
  expect(keepMsOf(stack, 'c', ['c'], 'c')).toBeNull();
  expect(keepMsOf(stack, 'main', ['c'], 'main')).toBeNull();
  expect(WARM_PAGES).toBe(2);
  expect(keepMsOf(stack, 'b', ['c'], 'c')).toBe(WARM_KEEP_MS);
  expect(keepMsOf(stack, 'a', ['c'], 'c')).toBe(WARM_KEEP_MS);
  expect(keepMsOf(stack, 'main', ['c'], 'c')).toBe(0);
  expect(keepMsOf(stack, 'b', ['c'], 'c', true)).toBe(0);
  expect(keepMsOf(stack, 'c', ['c'], 'c', true)).toBeNull();
  expect(coolPage(stack, 'main').live).toEqual(['c', 'b', 'a']);
  expect(coolPage(stack, 'gone')).toBe(stack);
});

test('past the cap, the pages near the screen closest to the page read are kept, in page order', () => {
  const order = Array.from({ length: NEAR_MAX + 4 }, (_, index) => `p${index}`);
  expect(capNear(order.slice(0, 3), order, 'p1')).toEqual(['p0', 'p1', 'p2']);
  const kept = capNear(order, order, 'p9');
  expect(kept).toHaveLength(NEAR_MAX);
  expect(kept).toEqual(order.slice(order.length - NEAR_MAX));
});

test('sections read the main page first; a page deleted while mounted keeps its place', () => {
  const placed = sectionsOf([a, main, b, c], [], []);
  expect(placed.map((item) => item.id)).toEqual(['main', 'a', 'b', 'c']);
  expect(sectionsOf([a, main, b, c], placed, [])).toBe(placed);

  const kept = sectionsOf([main, a, c], placed, ['b']);
  expect(kept.map((item) => item.id)).toEqual(['main', 'a', 'b', 'c']);
  expect(sectionsOf([main, a, c], kept, []).map((item) => item.id)).toEqual(['main', 'a', 'c']);

  const renamed = { ...a, title: 'new name' };
  expect(sectionsOf([main, renamed, b, c], placed, [])[1]).toBe(renamed);
});

test('artifacts open as tabs; closing the one shown shows its neighbour, the last one the pages', () => {
  const one = openArtifact(EMPTY_STACK, 'f1');
  const two = openArtifact(one, 'f2');
  expect(two).toMatchObject({ artifacts: ['f1', 'f2'], artifactId: 'f2' });
  expect(openArtifact(two, 'f2')).toBe(two);
  expect(closeArtifact(two, 'f2')).toMatchObject({ artifacts: ['f1'], artifactId: 'f1' });
  expect(closeArtifact(two, 'f1')).toMatchObject({ artifacts: ['f2'], artifactId: 'f2' });
  expect(closeArtifact(one, 'f1')).toMatchObject({ artifacts: [], artifactId: null });
  expect(showPages(two).artifactId).toBeNull();
  expect(showPages(EMPTY_STACK)).toBe(EMPTY_STACK);
});

test('previews reuse one tab; opening it for real keeps it; an open tab just shows', () => {
  const one = openArtifact(EMPTY_STACK, 'f1');
  const a = previewArtifact(one, 'p1');
  expect(a).toMatchObject({ artifacts: ['f1', 'p1'], artifactId: 'p1', preview: 'p1' });
  const b = previewArtifact(showPages(a), 'p2');
  expect(b).toMatchObject({ artifacts: ['f1', 'p2'], artifactId: 'p2', preview: 'p2' });
  expect(previewArtifact(b, 'f1')).toMatchObject({ artifacts: ['f1', 'p2'], artifactId: 'f1' });
  const kept = openArtifact(b, 'p2');
  expect(kept.preview).toBeNull();
  expect(previewArtifact(kept, 'p3').artifacts).toEqual(['f1', 'p2', 'p3']);
  expect(closeArtifact(b, 'p2')).toMatchObject({ artifacts: ['f1'], preview: null });
});
