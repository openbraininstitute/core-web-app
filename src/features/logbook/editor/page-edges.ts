import { Extension } from '@tiptap/core';
import { GapCursor } from '@tiptap/pm/gapcursor';
import { NodeSelection, Selection, TextSelection } from '@tiptap/pm/state';

import { CaretAt, PageEdge } from '@/features/logbook/types';

import type { Editor } from '@tiptap/core';
import type { EditorState } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import type { IPageEdgesOptions, TCaretAt, TPageEdge } from '@/features/logbook/types';

/** True when the caret is at the page's first or last place, where an arrow leaves the page. */
export function atPageEdge(
  state: EditorState,
  view: EditorView,
  edge: TPageEdge,
  vertical: boolean
): boolean {
  const { selection, doc } = state;
  const after = edge === PageEdge.After;
  const bound = after ? Selection.atEnd(doc) : Selection.atStart(doc);
  if (!(selection instanceof TextSelection))
    return after ? selection.to >= bound.to : selection.from <= bound.from;
  if (!selection.empty) return false;
  if (!vertical) return selection.head === bound.head;
  return (
    selection.$head.start() === bound.$head.start() && view.endOfTextblock(after ? 'down' : 'up')
  );
}

/**
 * Puts the caret at a page's start or end. A card there would be selected, and the next key would
 * replace it: the caret goes beside the card instead.
 */
export function focusPageEdge(editor: Editor, at: TCaretAt): void {
  editor.commands.focus(at);
  const { doc, selection, tr } = editor.state;
  if (!(selection instanceof NodeSelection)) return;
  const beside = doc.resolve(at === CaretAt.End ? doc.content.size : 0);
  editor.view.dispatch(tr.setSelection(new GapCursor(beside)));
}

/** Arrow keys at a page's start or end move the caret to the page before or after it. */
export const PageEdges = Extension.create<IPageEdgesOptions>({
  name: 'pageEdges',
  priority: 10,
  addOptions: () => ({ onEdge: () => false }),
  addKeyboardShortcuts() {
    const leave = (edge: TPageEdge, vertical: boolean) => (): boolean =>
      atPageEdge(this.editor.state, this.editor.view, edge, vertical) && this.options.onEdge(edge);
    return {
      ArrowDown: leave(PageEdge.After, true),
      ArrowRight: leave(PageEdge.After, false),
      ArrowUp: leave(PageEdge.Before, true),
      ArrowLeft: leave(PageEdge.Before, false),
    };
  },
});
