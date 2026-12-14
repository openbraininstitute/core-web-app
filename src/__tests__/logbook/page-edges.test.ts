import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { afterEach, expect, test, vi } from 'vitest';

import { atPageEdge, PageEdges } from '@/features/logbook/editor/page-edges';
import { PageEdge } from '@/features/logbook/types';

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
