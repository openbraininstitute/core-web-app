import { HocuspocusProvider, HocuspocusProviderWebsocket } from '@hocuspocus/provider';
import { Editor } from '@tiptap/core';
import { GapCursor } from '@tiptap/pm/gapcursor';
import { afterEach, expect, test } from 'vitest';
import * as Y from 'yjs';

import { writeMarkdown } from '@/__tests__/logbook/blocks/markdown';
import { ChangeFeed } from '@/features/logbook/collaboration/changes';
import { FRAGMENT } from '@/features/logbook/constants';
import { editorExtensions } from '@/features/logbook/editor/extensions';

import type { IActor } from '@/features/logbook/types';

const me: IActor = {
  key: 'u-ada',
  name: 'Ada',
  initials: 'A',
  colour: '#1d4ed8',
  agent: false,
  ownerId: null,
};
const TABLE = '| a | b |\n| --- | --- |\n| 1 | 2 |';
// The editor mounts and renders the page on timers.
const settled = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

let close: (() => void) | null = null;
afterEach(() => close?.());

// A page as an agent wrote it (ids on its top-level blocks only), in the app's own editor, on a
// socket that never connects. `sent` counts the changes the editor makes to the shared page.
async function open(markdown: string, editable = true) {
  const doc = new Y.Doc();
  if (markdown !== '') writeMarkdown(doc, markdown);
  const socket = new HocuspocusProviderWebsocket({ url: 'ws://page.test', autoConnect: false });
  const provider = new HocuspocusProvider({
    websocketProvider: socket,
    name: 'page',
    document: doc,
  });
  let sent = 0;
  doc.on('update', () => {
    sent += 1;
  });
  const editor = new Editor({
    editable,
    extensions: editorExtensions({
      provider,
      me,
      feed: new ChangeFeed(),
      resolve: () => me,
      caretName: () => me.name,
      highlights: () => false,
      ready: () => true,
      onOutdated: () => undefined,
      onEdge: () => false,
    }),
  });
  close = () => {
    editor.destroy();
    provider.destroy();
    socket.destroy();
  };
  await settled();
  provider.synced = true;
  await settled();
  return { doc, editor, sent: () => sent };
}

const blocksOf = (doc: Y.Doc): Y.XmlElement[] =>
  doc
    .getXmlFragment(FRAGMENT)
    .toArray()
    .filter((block) => block instanceof Y.XmlElement);
const idsOf = (doc: Y.Doc): unknown[] => blocksOf(doc).map((block) => block.getAttribute('id'));

test('opening a page, and clicking in it, changes nothing: only writing does', async () => {
  const pages = {
    'a list and a table': `- a\n- b\n\n${TABLE}\n\nText.`,
    'a table at the end': `Text.\n\n${TABLE}`,
    'a heading at the end': 'Text.\n\n## End',
    'a list at the end': 'Text.\n\n- a\n- b',
    'a new, empty page': '',
  };
  for (const [name, markdown] of Object.entries(pages))
    for (const editable of [true, false]) {
      const { editor, sent } = await open(markdown, editable);
      editor.commands.setTextSelection(1);
      editor.commands.focus(null, { scrollIntoView: false });
      editor.commands.blur();
      await settled();
      expect([name, editable, sent()]).toEqual([name, editable, 0]);
      close?.();
    }
});

test('a block a person adds gets its id; the blocks an agent wrote keep theirs', async () => {
  const { doc, editor } = await open(`- a\n- b\n\n${TABLE}`);
  const before = idsOf(doc);
  editor.commands.insertContentAt(editor.state.doc.content.size, {
    type: 'paragraph',
    content: [{ type: 'text', text: 'Typed.' }],
  });
  const after = idsOf(doc);
  expect(after.slice(0, -1)).toEqual(before);
  expect(after.at(-1)).toEqual(expect.any(String));
  expect(new Set(after).size).toBe(after.length);
});

test('after a last table the gap cursor takes the text, as a new paragraph with its id', async () => {
  const { doc, editor } = await open(`Text.\n\n${TABLE}`);
  expect(blocksOf(doc).map((block) => block.nodeName)).toEqual(['paragraph', 'table']);
  const end = editor.state.doc.resolve(editor.state.doc.content.size);
  editor.view.dispatch(editor.state.tr.setSelection(new GapCursor(end)));
  editor.commands.insertContent('A note.');
  expect(blocksOf(doc).at(-1)?.toString()).toMatch(/^<paragraph id="[^"]+">A note\.<\/paragraph>$/);
});
