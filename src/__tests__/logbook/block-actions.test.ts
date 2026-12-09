import { Editor } from '@tiptap/core';
import { UniqueID } from '@tiptap/extension-unique-id';
import { afterEach, expect, test } from 'vitest';

import { BLOCK_TYPES, contentExtensions } from '@/features/logbook/blocks/extensions';
import {
  addBelow,
  addDividerBelow,
  addTableBelow,
  deleteBlock,
  findBlock,
  kindOfBlock,
  selectForInsert,
  turnInto,
} from '@/features/logbook/editor/block-actions';
import { insertAfterBlock } from '@/features/logbook/editor/insert';
import { BlockKind } from '@/features/logbook/types';

import type { JSONContent } from '@tiptap/core';

let editor: Editor | null = null;
afterEach(() => editor?.destroy());

// Block ids are written by hand: no view runs here to give them.
const text = (value: string, id?: string): JSONContent => ({
  type: 'paragraph',
  ...(id === undefined ? {} : { attrs: { id } }),
  content: [{ type: 'text', text: value }],
});
const list = (type: string, ...items: string[]): JSONContent => ({
  type,
  content: items.map((item) => ({ type: 'listItem', content: [text(item)] })),
});
const entity: JSONContent = {
  type: 'entity',
  attrs: { label: 'CA1', type: 'circuit', entityId: 'c-1' },
};

function open(...content: JSONContent[]) {
  const made = new Editor({
    extensions: [...contentExtensions, UniqueID.configure({ types: [...BLOCK_TYPES] })],
    content: { type: 'doc', content },
  });
  editor = made;
  const at = (index: number): number => {
    let from = 0;
    for (let i = 0; i < index; i += 1) from += made.state.doc.child(i).nodeSize;
    return from;
  };
  return {
    editor: made as never,
    target: (index: number) => {
      const id: unknown = made.state.doc.child(index).attrs['id'];
      return { id: typeof id === 'string' ? id : null, from: at(index) };
    },
    shape: () =>
      (made.getJSON().content ?? []).map((block) =>
        block.type === 'heading' ? `h${block.attrs?.['level']}` : (block.type ?? '')
      ),
    textOf: (index: number) => made.state.doc.child(index).textContent,
    kindAt: (index: number) => kindOfBlock(made.state.doc.child(index)),
    raw: made,
  };
}

test('a block of text turns into each other kind and back, keeping its words', () => {
  const t = open(text('one'), text('two'), text('end'));
  expect(t.kindAt(1)).toBe(BlockKind.Paragraph);
  const steps = [
    [BlockKind.Heading2, 'h2'],
    [BlockKind.Heading5, 'h5'],
    [BlockKind.Heading4, 'h4'],
    [BlockKind.BulletList, 'bulletList'],
    [BlockKind.OrderedList, 'orderedList'],
    [BlockKind.Quote, 'blockquote'],
    [BlockKind.CodeBlock, 'codeBlock'],
    [BlockKind.Paragraph, 'paragraph'],
  ] as const;
  for (const [kind, shape] of steps) {
    expect(turnInto(t.editor, t.target(1), kind)).toBe(true);
    expect(t.shape()).toEqual(['paragraph', shape, 'paragraph']);
    expect(t.textOf(1)).toBe('two');
    expect(t.kindAt(1)).toBe(kind);
  }
  expect(turnInto(t.editor, t.target(1), BlockKind.Paragraph)).toBe(false);
  const card = open(entity);
  expect(card.kindAt(0)).toBeNull();
  expect(turnInto(card.editor, card.target(0), BlockKind.Heading1)).toBe(false);
});

test('after a turn into, the caret is at the end of the block: the next key adds to it', () => {
  const t = open(text('one'), text('two'), text('end'));
  expect(turnInto(t.editor, t.target(1), BlockKind.Heading2)).toBe(true);
  expect(t.raw.state.selection.empty).toBe(true);
  t.raw.commands.insertContent('!');
  expect(t.textOf(1)).toBe('two!');
});

test('a list turned into text gives one paragraph per item', () => {
  const t = open(list('bulletList', 'a', 'b'), text('after'));
  expect(turnInto(t.editor, t.target(0), BlockKind.Paragraph)).toBe(true);
  expect(t.shape()).toEqual(['paragraph', 'paragraph', 'paragraph']);
  expect([t.textOf(0), t.textOf(1), t.textOf(2)]).toEqual(['a', 'b', 'after']);
});

test('the block is found by its id after others moved it, and not at all once it is gone', () => {
  const t = open(text('one', 'b-1'), text('two', 'b-2'));
  const second = t.target(1);
  expect(second.id).toBe('b-2');
  t.raw.commands.insertContentAt(0, text('zero'));
  expect(findBlock(t.editor, second)?.node.textContent).toBe('two');
  expect(deleteBlock(t.editor, second)).toBe(true);
  expect(t.shape()).toEqual(['paragraph', 'paragraph']);
  expect([t.textOf(0), t.textOf(1)]).toEqual(['zero', 'one']);
  expect(findBlock(t.editor, second)).toBeNull();
  expect(deleteBlock(t.editor, second)).toBe(false);
  expect(turnInto(t.editor, second, BlockKind.Heading1)).toBe(false);
});

test('add below puts an empty block right under the block, with the caret in it', () => {
  const t = open(text('one'), text('two'));
  expect(addBelow(t.editor, t.target(0), BlockKind.BulletList)).toBe(true);
  expect(t.shape()).toEqual(['paragraph', 'bulletList', 'paragraph']);
  t.raw.commands.insertContent('typed');
  expect(t.textOf(1)).toBe('typed');

  expect(addBelow(t.editor, t.target(0), BlockKind.Quote)).toBe(true);
  t.raw.commands.insertContent('quoted');
  expect(t.shape().slice(0, 2)).toEqual(['paragraph', 'blockquote']);
  expect(t.textOf(1)).toBe('quoted');

  expect(addDividerBelow(t.editor, t.target(0))).toBe(true);
  expect(t.shape()[1]).toBe('horizontalRule');

  expect(addTableBelow(t.editor, t.target(0), 3)).toBe(true);
  t.raw.commands.insertContent('head');
  const table = t.raw.state.doc.child(1);
  expect(table.type.name).toBe('table');
  expect(table.childCount).toBe(3);
  const head: string[] = [];
  table.firstChild?.forEach((cell) => {
    head.push(cell.type.name);
  });
  expect(head).toEqual(['tableHeader', 'tableHeader', 'tableHeader']);
  expect(t.raw.state.doc.child(1).firstChild?.firstChild?.textContent).toBe('head');
});

test('what an Insert action adds lands under the chosen block, text or card', () => {
  const t = open(text('one'), entity, text('three'));
  t.raw.commands.setTextSelection(1);
  expect(selectForInsert(t.editor, t.target(1))).toBe(true);
  insertAfterBlock(t.editor, { type: 'horizontalRule' });
  expect(t.shape()).toEqual(['paragraph', 'entity', 'horizontalRule', 'paragraph']);
  expect(selectForInsert(t.editor, t.target(0))).toBe(true);
  insertAfterBlock(t.editor, { type: 'codeBlock' });
  expect(t.shape()).toEqual(['paragraph', 'codeBlock', 'entity', 'horizontalRule', 'paragraph']);
});
