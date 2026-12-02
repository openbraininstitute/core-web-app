import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import { isNil, isNotNil } from 'es-toolkit';
import { match } from 'ts-pattern';

import { HEADING_LEVELS, styleOfLevel } from '@/features/logbook/editor/formats';
import { BlockKind } from '@/features/logbook/types';

import type { JSONContent } from '@tiptap/core';
import type { Node as PmNode } from '@tiptap/pm/model';
import type { Transaction } from '@tiptap/pm/state';
import type { Editor } from '@tiptap/react';
import type { IBlockTarget, IFoundBlock, TBlockKind } from '@/features/logbook/types';

const KIND_OF_NODE: Readonly<Record<string, TBlockKind>> = {
  paragraph: BlockKind.Paragraph,
  orderedList: BlockKind.OrderedList,
  bulletList: BlockKind.BulletList,
  codeBlock: BlockKind.CodeBlock,
  blockquote: BlockKind.Quote,
};

/** What a block is, among the kinds text can be turned into. Null for a card, a table or a rule. */
export const kindOfBlock = (node: PmNode): TBlockKind | null =>
  node.type.name === 'heading'
    ? styleOfLevel(node.attrs['level'])
    : (KIND_OF_NODE[node.type.name] ?? null);

/** Finds the block where it is now: by its id, or at `from` when it has none. Null once it is gone. */
export function findBlock(editor: Editor, target: IBlockTarget): IFoundBlock | null {
  const { doc } = editor.state;
  let found: IFoundBlock | null = null;
  if (isNotNil(target.id)) {
    doc.forEach((node, from) => {
      if (isNil(found) && node.attrs['id'] === target.id)
        found = { node, from, to: from + node.nodeSize };
    });
    return found;
  }
  if (target.from > doc.content.size || doc.resolve(target.from).depth !== 0) return null;
  const node = doc.nodeAt(target.from);
  return isNil(node) ? null : { node, from: target.from, to: target.from + node.nodeSize };
}

const selectInside =
  ({ from, to }: IFoundBlock) =>
  ({ tr }: { tr: Transaction }): boolean => {
    tr.setSelection(TextSelection.between(tr.doc.resolve(from + 1), tr.doc.resolve(to - 1)));
    return true;
  };

const caretAtEnd = ({ tr }: { tr: Transaction }): boolean => {
  tr.setSelection(TextSelection.create(tr.doc, tr.selection.to));
  return true;
};

/** Turns a block of text into another kind, in one change (one undo step, one message to the others). */
export function turnInto(editor: Editor, target: IBlockTarget, kind: TBlockKind): boolean {
  const block = findBlock(editor, target);
  if (isNil(block)) return false;
  const now = kindOfBlock(block.node);
  if (isNil(now) || now === kind) return false;
  const chain = editor.chain().focus().command(selectInside(block)).clearNodes();
  return match(kind)
    .with(BlockKind.Paragraph, () => chain)
    .with(BlockKind.OrderedList, () => chain.toggleOrderedList())
    .with(BlockKind.BulletList, () => chain.toggleBulletList())
    .with(BlockKind.CodeBlock, () => chain.setCodeBlock())
    .with(BlockKind.Quote, () => chain.setBlockquote())
    .otherwise((heading) => chain.setHeading({ level: HEADING_LEVELS[heading] }))
    .command(caretAtEnd)
    .run();
}

export function deleteBlock(editor: Editor, target: IBlockTarget): boolean {
  const block = findBlock(editor, target);
  if (isNil(block)) return false;
  return editor.chain().focus().deleteRange({ from: block.from, to: block.to }).run();
}

/**
 * Copies a block the way the editor copies a selection, so a paste gives the same block back
 * (here or in another page) and plain text elsewhere.
 */
export async function copyBlock(editor: Editor, target: IBlockTarget): Promise<void> {
  const block = findBlock(editor, target);
  if (isNil(block)) throw new Error('This block is gone.');
  const { dom, text } = editor.view.serializeForClipboard(
    editor.state.doc.slice(block.from, block.to)
  );
  await navigator.clipboard.write([
    new ClipboardItem({
      'text/html': new Blob([dom.innerHTML], { type: 'text/html' }),
      'text/plain': new Blob([text], { type: 'text/plain' }),
    }),
  ]);
}

const PARAGRAPH: JSONContent = { type: 'paragraph' };
const listOf = (type: string): JSONContent => ({
  type,
  content: [{ type: 'listItem', content: [PARAGRAPH] }],
});

/** A new empty block of a kind, and how deep its first line of text sits in it. */
const newBlockOf = (kind: TBlockKind): { readonly content: JSONContent; readonly depth: number } =>
  match(kind)
    .with(BlockKind.Paragraph, () => ({ content: PARAGRAPH, depth: 1 }))
    .with(BlockKind.OrderedList, () => ({ content: listOf('orderedList'), depth: 3 }))
    .with(BlockKind.BulletList, () => ({ content: listOf('bulletList'), depth: 3 }))
    .with(BlockKind.CodeBlock, () => ({ content: { type: 'codeBlock' }, depth: 1 }))
    .with(BlockKind.Quote, () => ({
      content: { type: 'blockquote', content: [PARAGRAPH] },
      depth: 2,
    }))
    .otherwise((heading) => ({
      content: { type: 'heading', attrs: { level: HEADING_LEVELS[heading] } },
      depth: 1,
    }));

function insertBelow(
  editor: Editor,
  target: IBlockTarget,
  content: JSONContent,
  depth: number | null
): boolean {
  const block = findBlock(editor, target);
  if (isNil(block)) return false;
  const chain = editor.chain().focus().insertContentAt(block.to, content);
  return (isNil(depth) ? chain : chain.setTextSelection(block.to + depth)).run();
}

export function addBelow(editor: Editor, target: IBlockTarget, kind: TBlockKind): boolean {
  const { content, depth } = newBlockOf(kind);
  return insertBelow(editor, target, content, depth);
}

export const addDividerBelow = (editor: Editor, target: IBlockTarget): boolean =>
  insertBelow(editor, target, { type: 'horizontalRule' }, null);

/** Adds a `size` × `size` table, its first row a header, under the block, with the caret in its first cell. */
export function addTableBelow(editor: Editor, target: IBlockTarget, size: number): boolean {
  const row = (cell: string): JSONContent => ({
    type: 'tableRow',
    content: Array.from({ length: size }, () => ({ type: cell, content: [PARAGRAPH] })),
  });
  const table: JSONContent = {
    type: 'table',
    content: [row('tableHeader'), ...Array.from({ length: size - 1 }, () => row('tableCell'))],
  };
  return insertBelow(editor, target, table, 4);
}

/**
 * Puts the selection on the block, so what the Insert actions add (entities, files) lands right
 * under it: they insert after the block that holds the selection.
 */
export function selectForInsert(editor: Editor, target: IBlockTarget): boolean {
  const block = findBlock(editor, target);
  if (isNil(block)) return false;
  return editor
    .chain()
    .command(({ tr }) => {
      tr.setSelection(
        block.node.isAtom || block.node.type.name === 'table'
          ? NodeSelection.create(tr.doc, block.from)
          : TextSelection.near(tr.doc.resolve(block.to - 1), -1)
      );
      return true;
    })
    .run();
}
