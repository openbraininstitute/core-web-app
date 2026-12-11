import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Editor } from '@tiptap/core';
import { UniqueID } from '@tiptap/extension-unique-id';
import { afterEach, expect, test, vi } from 'vitest';

import { PageKind } from '@/api/logbook/types';
import { contentExtensions } from '@/features/logbook/blocks/extensions';
import { PageEdits } from '@/features/logbook/collaboration/page-edits';
import { FilesTab } from '@/features/logbook/log/files-tab';
import { headingsOf, outlineTreeOf } from '@/features/logbook/log/outline';
import { ArtifactKind } from '@/features/logbook/types';

import type { IPage } from '@/api/logbook/types';
import type { IArtifact } from '@/features/logbook/types';

const file = (path: string): IArtifact => ({
  id: path,
  name: path.split('/').pop() ?? path,
  where: path.split('/').slice(0, -1).join('/'),
  size: 10,
  savedAt: '2026-11-14T10:00:00Z',
  kind: ArtifactKind.Other,
  path,
  assetId: null,
  pageId: null,
});
const synced: IArtifact = { ...file('Main'), id: 'document:a1', path: null, where: 'synced' };

vi.mock('@/features/logbook/api/log-files', async (original) => ({
  ...(await original<typeof import('@/features/logbook/api/log-files')>()),
  useArtifacts: () => ({
    status: 'success',
    data: [synced, file('figures/rate.png'), file('data/runs/v.csv'), file('notes.txt')],
  }),
}));
const context = vi.hoisted(() => ({
  logId: 'log-1',
  project: { virtualLabId: 'lab', projectId: 'project' },
}));
const pageCalls = vi.hoisted(() => ({ rename: vi.fn(), remove: vi.fn() }));
vi.mock('@/features/logbook/api/pages', async (original) => ({
  ...(await original<typeof import('@/features/logbook/api/pages')>()),
  useRenamePage: () => ({ mutateAsync: pageCalls.rename }),
  useDeleteSection: () => ({ mutateAsync: pageCalls.remove }),
}));
vi.mock('@/features/logbook/log/context', () => ({ useLogContext: () => context }));

let editor: Editor | null = null;
let logs = 1;
afterEach(() => {
  editor?.destroy();
  logs += 1;
  context.logId = `log-${logs}`;
});

const heading = (level: number, value: string, id?: string) => ({
  type: 'heading',
  attrs: { level, id },
  content: value === '' ? [] : [{ type: 'text', text: value }],
});
const text = (value: string) => ({ type: 'paragraph', content: [{ type: 'text', text: value }] });

const make = (content: object[], ids = false): Editor =>
  new Editor({
    extensions: ids
      ? [...contentExtensions, UniqueID.configure({ types: ['heading'] })]
      : contentExtensions,
    content: { type: 'doc', content },
  });

const page = (id: string, kind: IPage['kind'] = PageKind.Section): IPage => ({
  id,
  researchId: 'log-1',
  kind,
  title: id,
  position: 0,
  version: 1,
  editedAt: '2026-11-20T12:00:00Z',
  editedBy: null,
});
const MAIN = page('Main', PageKind.Main);

const show = (
  content: object[],
  active: string | null = null,
  ids = false,
  { pages = [MAIN], pageId = MAIN.id, edits = new PageEdits() } = {}
) => {
  editor = make(content, ids);
  const calls = { onShow: vi.fn(), onOpenArtifact: vi.fn(), onOpenPage: vi.fn() };
  render(
    <FilesTab
      editor={editor as never}
      active={active}
      pages={pages}
      pageId={pageId}
      edits={edits}
      {...calls}
    />
  );
  return calls;
};
const rows = (label: string): string[] =>
  Array.from(
    screen.getByRole('tree', { name: label }).querySelectorAll('[role="treeitem"]'),
    (row) => `${row.getAttribute('aria-level')}:${row.getAttribute('title')?.split(' · ')[0]}`
  );
const row = (name: string) => screen.getByRole('treeitem', { name: new RegExp(name) });

test('the headings of the page, top level only, nest under the heading before them', () => {
  editor = make([
    heading(1, 'My log'),
    text('intro'),
    heading(2, 'Methods'),
    heading(3, ' Setup '),
    { type: 'callout', attrs: { kind: 'note' }, content: [heading(2, 'Inside a callout')] },
    heading(2, 'Results'),
  ]);
  const found = headingsOf(editor.state.doc);
  for (const item of found) expect(editor.state.doc.nodeAt(item.at)?.type.name).toBe('heading');
  const names = (nodes: ReturnType<typeof outlineTreeOf>): unknown[] =>
    nodes.map((node) => [node.heading.text, ...names(node.children)]);
  expect(names(outlineTreeOf(found))).toEqual([['My log', ['Methods', ['Setup']], ['Results']]]);
});

test('Files: folders first, then the files at the top; no document row, no synced copies', () => {
  const calls = show([heading(1, 'My log')], 'notes.txt');
  expect(rows('Files')).toEqual(['1:data/', '1:figures/', '1:notes.txt']);
  expect(row('notes.txt').getAttribute('aria-selected')).toBe('true');

  fireEvent.click(row('data/'));
  fireEvent.click(row('runs/'));
  expect(rows('Files')).toContain('3:v.csv');
  fireEvent.click(row('v.csv'));
  expect(calls.onOpenArtifact).toHaveBeenCalledWith('data/runs/v.csv');
});

test('Files: a search keeps the files whose path matches, folders open and foldable; each file says its size', () => {
  show([heading(1, 'My log')]);
  expect(row('notes.txt').getAttribute('title')).toMatch(/^notes\.txt · 10 /);

  fireEvent.change(screen.getByLabelText('Search files'), { target: { value: 'RUNS' } });
  expect(rows('Files')).toEqual(['1:data/', '2:runs/', '3:v.csv']);
  fireEvent.click(row('runs/'));
  expect(rows('Files')).toEqual(['1:data/', '2:runs/']);
  fireEvent.change(screen.getByLabelText('Search files'), { target: { value: 'run' } });
  expect(rows('Files')).toEqual(['1:data/', '2:runs/', '3:v.csv']);
  fireEvent.change(screen.getByLabelText('Search files'), { target: { value: 'nothing-here' } });
  expect(screen.getByText('No file matches “nothing-here”.')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Search files'), { target: { value: '' } });
  expect(rows('Files')).toEqual(['1:data/', '1:figures/', '1:notes.txt']);
});

test('the open folders, folded headings and shut parts of a log outlive the tab', () => {
  const content = [heading(1, 'My log', 'a'), heading(2, 'Methods', 'b')];
  const first = show(content, null, true);
  fireEvent.click(row('figures/'));
  fireEvent.keyDown(row('My log'), { key: 'ArrowLeft' });
  fireEvent.click(screen.getByRole('button', { name: 'Files' }));
  cleanup();
  editor?.destroy();
  expect(first.onOpenArtifact).not.toHaveBeenCalled();

  show(content, null, true);
  expect(screen.getByRole('button', { name: 'Files' }).getAttribute('aria-expanded')).toBe('false');
  fireEvent.click(screen.getByRole('button', { name: 'Files' }));
  expect(rows('Files')).toContain('2:rate.png');
  expect(rows('Outline')).toEqual(['1:My log']);
});

test('Outline: a click shows the heading and does not fold it; the arrow keys fold and unfold', () => {
  const calls = show([heading(1, 'My log'), heading(2, 'Methods'), heading(3, 'Setup')]);
  expect(rows('Outline')).toEqual(['1:My log', '2:Methods', '3:Setup']);

  fireEvent.click(row('Methods'));
  expect(calls.onShow).toHaveBeenCalledWith(editor?.state.doc.child(0).nodeSize);
  expect(rows('Outline')).toContain('3:Setup');

  fireEvent.keyDown(row('Methods'), { key: 'ArrowLeft' });
  expect(rows('Outline')).toEqual(['1:My log', '2:Methods']);
  fireEvent.keyDown(row('Methods'), { key: 'ArrowRight' });
  expect(rows('Outline')).toContain('3:Setup');
});

test('a nested row curves in from its parent; a line runs on while more siblings follow', () => {
  show([heading(1, 'My log'), heading(2, 'Methods'), heading(3, 'Setup'), heading(2, 'Results')]);
  const lines = (name: string) => {
    const found = row(name).querySelectorAll<HTMLElement>('[data-line]');
    return Array.from(found, (line) => `${line.getAttribute('data-line')}@${line.style.left}`);
  };
  expect(lines('My log')).toEqual([]);
  expect(lines('Methods')).toEqual(['rail@15px', 'elbow@15px']);
  expect(lines('Setup')).toEqual(['rail@15px', 'elbow@29px']);
  expect(lines('Results')).toEqual(['elbow@15px']);
});

test('a folded section stays folded when a heading is added above it', () => {
  show(
    [heading(1, 'My log', 'a'), heading(2, 'Methods', 'b'), heading(3, 'Setup', 'c')],
    null,
    true
  );
  fireEvent.keyDown(row('Methods'), { key: 'ArrowLeft' });
  expect(rows('Outline')).toEqual(['1:My log', '2:Methods']);
  act(() => {
    editor?.commands.insertContentAt(0, heading(1, 'Summary'));
  });
  expect(rows('Outline')).toEqual(['1:Summary', '1:My log', '2:Methods']);
});

test('the outline marks the section the cursor is in, or its folded parent, and scrolls to it', () => {
  show([heading(1, 'My log'), text('intro'), heading(2, 'Methods'), text('steps')]);
  const scroll = vi.spyOn(Element.prototype, 'scrollIntoView');
  const selected = () =>
    screen
      .getByRole('tree', { name: 'Outline' })
      .querySelector('[aria-selected="true"]')
      ?.getAttribute('title');
  expect(selected()).toBe('My log');

  act(() => {
    editor?.commands.setTextSelection((editor?.state.doc.content.size ?? 0) - 2);
  });
  expect(selected()).toBe('Methods');
  expect(scroll.mock.contexts.at(-1)).toBe(row('Methods'));

  fireEvent.keyDown(row('My log'), { key: 'ArrowLeft' });
  expect(selected()).toBe('My log');
  scroll.mockRestore();
});

test('the outline follows the live page', () => {
  show([heading(1, 'My log'), text('intro')]);
  expect(rows('Outline')).toEqual(['1:My log']);
  act(() => {
    editor?.commands.insertContentAt(editor.state.doc.content.size, heading(2, 'Results'));
  });
  expect(rows('Outline')).toEqual(['1:My log', '2:Results']);
});

test('a page with no heading says so', () => {
  show([text('intro')]);
  expect(screen.getByText('No sections yet. Headings in the log show up here.')).toBeTruthy();
});

test('a log made now, one page with ## sections, shows no page list', () => {
  show([heading(2, 'Methods')]);
  expect(screen.queryByRole('button', { name: 'Pages' })).toBeNull();
  expect(screen.queryByRole('list', { name: 'Pages' })).toBeNull();
});

test('an older log lists its section pages: open, move with the arrows, rename, edits not seen', () => {
  const pages = [MAIN, page('a'), page('b')];
  const edits = new PageEdits();
  const writer = {
    key: 'u2',
    name: 'Ada',
    initials: 'A',
    colour: '#000',
    agent: false,
    ownerId: null,
  };
  edits.receive({ pageId: 'b', at: 1, actors: [writer] });
  const calls = show([heading(2, 'Methods')], null, false, { pages, pageId: 'a', edits });

  const pageRow = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}`) });
  expect(pageRow('a').getAttribute('aria-current')).toBe('page');
  expect([pageRow('Main'), pageRow('a'), pageRow('b')].map((r) => r.tabIndex)).toEqual([-1, 0, -1]);
  expect(screen.getByRole('img', { name: 'Edited by Ada' })).toBeTruthy();

  fireEvent.click(pageRow('b'));
  expect(calls.onOpenPage).toHaveBeenLastCalledWith(pages[2]);
  fireEvent.keyDown(pageRow('a'), { key: 'ArrowUp' });
  expect(document.activeElement).toBe(pageRow('Main'));
  expect(calls.onOpenPage).toHaveBeenLastCalledWith(MAIN);

  fireEvent.doubleClick(pageRow('Main'));
  expect(screen.queryByRole('textbox', { name: 'Name of the page' })).toBeNull();
  pageCalls.rename.mockResolvedValue(pages[1]);
  fireEvent.doubleClick(pageRow('a'));
  const field = screen.getByRole('textbox', { name: 'Name of the page' });
  fireEvent.change(field, { target: { value: 'Results' } });
  fireEvent.keyDown(field, { key: 'Enter' });
  expect(pageCalls.rename).toHaveBeenCalledWith({ page: pages[1], title: 'Results' });
});

test('a heading with no block id keeps its fold when a heading is added above it', () => {
  show([heading(1, 'Intro'), heading(1, 'Methods'), heading(2, 'Setup')]);
  fireEvent.keyDown(row('Methods'), { key: 'ArrowLeft' });
  expect(rows('Outline')).toEqual(['1:Intro', '1:Methods']);
  act(() => {
    editor?.chain().insertContentAt(0, heading(1, 'Abstract')).run();
  });
  expect(rows('Outline')).toEqual(['1:Abstract', '1:Intro', '1:Methods']);
});
