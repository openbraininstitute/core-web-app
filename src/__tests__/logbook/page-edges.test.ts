import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { afterEach, expect, test, vi } from 'vitest';

import { contentExtensions } from '@/features/logbook/blocks/extensions';
import { atPageEdge, focusPageEdge, PageEdges } from '@/features/logbook/editor/page-edges';
import { CaretAt, PageEdge } from '@/features/logbook/types';

let editor: Editor | null = null;
const make = (onEdge = vi.fn(() => true)): Editor => {
  editor = new Editor({
    extensions: [StarterKit, PageEdges.configure({ onEdge })],
    content: '<p>first</p><p>last</p>',
  });
  return editor;
};

afterEach(() => editor?.destroy());

test('the caret leaves the page only at its very start or end', () => {
  const page = make();
  const at = (pos: number, edge: (typeof PageEdge)[keyof typeof PageEdge]) => {
    page.commands.setTextSelection(pos);
    return atPageEdge(page.state, page.view, edge, false);
  };
  const end = page.state.doc.content.size - 1;
  expect(at(end, PageEdge.After)).toBe(true);
  expect(at(end - 1, PageEdge.After)).toBe(false);
  expect(at(1, PageEdge.Before)).toBe(true);
  expect(at(2, PageEdge.Before)).toBe(false);

  page.commands.setTextSelection({ from: 1, to: 3 });
  expect(atPageEdge(page.state, page.view, PageEdge.Before, false)).toBe(false);
});

test('an arrow at the page end asks to move on; elsewhere the editor keeps it', () => {
  const onEdge = vi.fn(() => true);
  const page = make(onEdge);
  const press = (key: string): void =>
    void page.view.someProp('handleKeyDown', (handle) =>
      handle(page.view, new KeyboardEvent('keydown', { key }))
    );
  page.commands.setTextSelection(page.state.doc.content.size - 1);
  press('ArrowRight');
  expect(onEdge).toHaveBeenLastCalledWith(PageEdge.After);

  onEdge.mockClear();
  page.commands.setTextSelection(3);
  press('ArrowLeft');
  expect(onEdge).not.toHaveBeenCalled();
});

const line = { type: 'paragraph', content: [{ type: 'text', text: 'Text.' }] };
const card = { type: 'entity', attrs: { label: 'CA1', type: 'circuit', entityId: 'c-1' } };
const pageOf = (...content: object[]): Editor => {
  editor = new Editor({ extensions: contentExtensions, content: { type: 'doc', content } });
  return editor;
};
const typed = (page: Editor): string[] => {
  page.view.dispatch(page.state.tr.insertText('x'));
  return (page.getJSON().content ?? []).map((block) => block.type ?? '');
};

test('entering a page at a card puts the caret beside the card: the next key keeps it', () => {
  // Selected, the card would be replaced by the key.
  const below = pageOf(line, card);
  focusPageEdge(below, CaretAt.End);
  expect(typed(below)).toEqual(['paragraph', 'entity', 'paragraph']);
  below.destroy();

  const above = pageOf(card, line);
  focusPageEdge(above, CaretAt.Start);
  expect(typed(above)).toEqual(['paragraph', 'entity', 'paragraph']);
  above.destroy();

  const text = pageOf(line);
  focusPageEdge(text, CaretAt.End);
  expect(typed(text)).toEqual(['paragraph']);
  expect(text.getText()).toBe('Text.x');
});
