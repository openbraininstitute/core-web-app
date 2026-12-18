import { isNil } from 'es-toolkit';

import { PageKind } from '@/api/logbook/types';
import { NEAR_MAX, WARM_KEEP_MS, WARM_PAGES } from '@/features/logbook/constants';

import type { IPage } from '@/api/logbook/types';
import type { IPageStack, ITabRef } from '@/features/logbook/types';

export const EMPTY_STACK: IPageStack = {
  live: [],
  artifacts: [],
  artifactId: null,
  preview: null,
};

export const tabKey = (tab: ITabRef): string => `${tab.kind}:${tab.id}`;

export const sameList = <T>(a: readonly T[], b: readonly T[]): boolean =>
  a.length === b.length && a.every((item, index) => item === b[index]);

export function withMember<T>(set: ReadonlySet<T>, item: T, member: boolean): ReadonlySet<T> {
  if (set.has(item) === member) return set;
  const next = new Set(set);
  if (member) next.add(item);
  else next.delete(item);
  return next;
}

/** Pages near the screen go first in `live`, in page order; the others keep their order. */
export function nearStack(stack: IPageStack, near: readonly string[]): IPageStack {
  const live = [...near, ...stack.live.filter((id) => !near.includes(id))];
  return sameList(live, stack.live) ? stack : { ...stack, live };
}

/** How long a mounted page stays: null near or active, the warm time for the last few, else 0. */
export function keepMsOf(
  stack: IPageStack,
  pageId: string,
  near: readonly string[],
  active: string | null,
  deleted = false
): number | null {
  if (deleted && !near.includes(pageId)) return 0;
  if (pageId === active || near.includes(pageId)) return null;
  const away = stack.live.filter((id) => id !== active && !near.includes(id));
  const at = away.indexOf(pageId);
  return at >= 0 && at < WARM_PAGES ? WARM_KEEP_MS : 0;
}

export const coolPage = (stack: IPageStack, pageId: string): IPageStack =>
  stack.live.includes(pageId)
    ? { ...stack, live: stack.live.filter((id) => id !== pageId) }
    : stack;

/** The pages near the screen, at most `NEAR_MAX`: past it, the ones closest to the page read. */
export function capNear(
  near: readonly string[],
  order: readonly string[],
  reading: string | null
): readonly string[] {
  if (near.length <= NEAR_MAX) return near;
  const centre = isNil(reading) ? order.indexOf(near[0] ?? '') : order.indexOf(reading);
  const distance = (id: string): number => Math.abs(order.indexOf(id) - centre);
  const kept = new Set(near.toSorted((a, b) => distance(a) - distance(b)).slice(0, NEAR_MAX));
  return near.filter((id) => kept.has(id));
}

/** The pages in reading order, main first; a deleted page keeps its place while mounted. */
export function sectionsOf(
  list: readonly IPage[],
  before: readonly IPage[],
  live: readonly string[]
): readonly IPage[] {
  const out = [
    ...list.filter((page) => page.kind === PageKind.Main),
    ...list.filter((page) => page.kind !== PageKind.Main),
  ];
  const known = new Set(out.map((page) => page.id));
  before.forEach((page, index) => {
    if (known.has(page.id) || !live.includes(page.id)) return;
    const previous = before
      .slice(0, index)
      .findLast((item) => out.some((placed) => placed.id === item.id));
    const at = isNil(previous) ? 0 : out.findIndex((placed) => placed.id === previous.id) + 1;
    out.splice(at, 0, page);
  });
  return sameList(out, before) ? before : out;
}

export function openArtifact(stack: IPageStack, id: string): IPageStack {
  const artifacts = stack.artifacts.includes(id) ? stack.artifacts : [...stack.artifacts, id];
  const preview = stack.preview === id ? null : stack.preview;
  if (stack.artifactId === id && artifacts === stack.artifacts && preview === stack.preview)
    return stack;
  return { ...stack, artifacts, artifactId: id, preview };
}

/**
 * Shows an artifact in the preview tab (the editor's preview-tab pattern): stepping through
 * the files with the arrow keys reuses one tab instead of opening one per file. An artifact
 * already open as a tab just shows.
 */
export function previewArtifact(stack: IPageStack, id: string): IPageStack {
  if (stack.artifacts.includes(id))
    return stack.artifactId === id ? stack : { ...stack, artifactId: id };
  const at = isNil(stack.preview) ? -1 : stack.artifacts.indexOf(stack.preview);
  const artifacts = at < 0 ? [...stack.artifacts, id] : stack.artifacts.with(at, id);
  return { ...stack, artifacts, artifactId: id, preview: id };
}

/** Closes an artifact tab; when it was on screen, the tab beside it shows, else the pages. */
export function closeArtifact(stack: IPageStack, id: string): IPageStack {
  const at = stack.artifacts.indexOf(id);
  if (at < 0) return stack;
  const artifacts = stack.artifacts.filter((item) => item !== id);
  const preview = stack.preview === id ? null : stack.preview;
  if (stack.artifactId !== id) return { ...stack, artifacts, preview };
  return {
    ...stack,
    artifacts,
    artifactId: artifacts[at] ?? artifacts[at - 1] ?? null,
    preview,
  };
}

export const showPages = (stack: IPageStack): IPageStack =>
  isNil(stack.artifactId) ? stack : { ...stack, artifactId: null };
