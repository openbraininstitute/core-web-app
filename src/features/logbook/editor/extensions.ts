import { Extension } from '@tiptap/core';
import { Collaboration, isChangeOrigin } from '@tiptap/extension-collaboration';
import { CollaborationCaret } from '@tiptap/extension-collaboration-caret';
import { UniqueID } from '@tiptap/extension-unique-id';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { isNil } from 'es-toolkit';

import { BLOCK_TYPES, contentExtensions } from '@/features/logbook/blocks/extensions';
import { CollaborationChanges } from '@/features/logbook/collaboration/changes';
import { FALLBACK_COLOUR, FRAGMENT } from '@/features/logbook/constants';
import { CalloutView } from '@/features/logbook/editor/blocks/callout-view';
import { EntityView } from '@/features/logbook/editor/blocks/entity-view';
import { FigureView } from '@/features/logbook/editor/blocks/figure-view';
import { FileView } from '@/features/logbook/editor/blocks/file-view';
import { PageLinkView } from '@/features/logbook/editor/blocks/page-link-view';
import { tokenize } from '@/features/logbook/editor/highlight';
import { Markdown } from '@/features/logbook/editor/markdown';
import { PageEdges } from '@/features/logbook/editor/page-edges';
import { PageLinkKeys } from '@/features/logbook/editor/page-link';
import { TokenKind } from '@/features/logbook/types';

import type { AnyExtension } from '@tiptap/core';
import type { Node as PmNode } from '@tiptap/pm/model';
import type { Transaction } from '@tiptap/pm/state';
import type { ReactNodeViewProps } from '@tiptap/react';
import type { ComponentType } from 'react';
import type { ICaretUser, IEditorOptions } from '@/features/logbook/types';

const views: Readonly<Record<string, ComponentType<ReactNodeViewProps>>> = {
  entity: EntityView,
  file: FileView,
  figure: FigureView,
  callout: CalloutView,
  pageLink: PageLinkView,
};

/** Cancels a drag that starts inside a block card's own UI; page text in a callout still drags. */
export function stopInnerDrag(event: Event): void {
  const target = event.target;
  const from = target instanceof Element ? target : (target as Node | null)?.parentElement;
  if (isNil(from?.closest('[data-node-view-wrapper]'))) return;
  if (isNil(from?.closest('[data-node-view-content]'))) event.preventDefault();
}

const InnerDragGuard = Extension.create({
  name: 'innerDragGuard',
  addProseMirrorPlugins: () => [
    new Plugin({
      view: (view) => {
        view.dom.addEventListener('dragstart', stopInnerDrag, true);
        return { destroy: () => view.dom.removeEventListener('dragstart', stopInnerDrag, true) };
      },
    }),
  ],
});

/**
 * A block this build does not know (a newer release wrote it) would otherwise be deleted from the
 * shared page. With this, the sync skips it and writes nothing more from this tab; `onOutdated`
 * tells the page to turn read-only and ask for a reload.
 */
export const guardedSync = (onOutdated: () => void) => ({ onInvalidContent: onOutdated });

export const withViews = (): AnyExtension[] => [
  ...contentExtensions.map((extension) => {
    const view = views[extension.name];
    return isNil(view)
      ? extension
      : extension.extend({ addNodeView: () => ReactNodeViewRenderer(view) });
  }),
  InnerDragGuard,
];

const CODE_BLOCK = 'codeBlock';

export function codeDecorations(doc: PmNode): DecorationSet {
  const decorations: Decoration[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name !== CODE_BLOCK) return !node.isTextblock;
    let offset = pos + 1;
    for (const line of node.textContent.split('\n')) {
      for (const token of tokenize(line))
        if (token.kind !== TokenKind.Text)
          decorations.push(
            Decoration.inline(offset + token.from, offset + token.from + token.text.length, {
              'data-tok': token.kind,
            })
          );
      offset += line.length + 1;
    }
    return false;
  });
  return DecorationSet.create(doc, decorations);
}

function touchesCode(tr: Transaction): boolean {
  let hit = false;
  const visit = (node: PmNode): boolean => {
    if (node.type.name === CODE_BLOCK) hit = true;
    return !hit && !node.isTextblock;
  };
  tr.steps.forEach((step, index) => {
    const after = tr.mapping.slice(index + 1);
    step.getMap().forEach((oldStart, oldEnd, newStart, newEnd) => {
      tr.docs[index]?.nodesBetween(oldStart, oldEnd, visit);
      tr.doc.nodesBetween(after.map(newStart, -1), after.map(newEnd, 1), visit);
    });
  });
  return hit;
}

export const codeHighlightKey = new PluginKey<DecorationSet>('codeHighlight');
export const CodeHighlight = Extension.create({
  name: 'codeHighlight',
  addProseMirrorPlugins: () => [
    new Plugin<DecorationSet>({
      key: codeHighlightKey,
      state: {
        init: (_config, state) => codeDecorations(state.doc),
        apply: (tr, old) => {
          if (!tr.docChanged) return old;
          return touchesCode(tr) ? codeDecorations(tr.doc) : old.map(tr.mapping, tr.doc);
        },
      },
      props: { decorations: (state) => codeHighlightKey.getState(state) },
    }),
  ],
});

export const caretColourOf = (user: Record<string, unknown>): string => {
  const colour = user['color'];
  return typeof colour === 'string' && /^#[0-9a-f]{6}$/i.test(colour) ? colour : FALLBACK_COLOUR;
};

function caretOf(name: string, colour: string): HTMLElement {
  const caret = document.createElement('span');
  caret.className = 'rl-caret';
  caret.style.borderColor = colour;
  const flag = document.createElement('span');
  flag.className = 'rl-flag';
  flag.style.background = colour;
  flag.textContent = name.split(/\s+/)[0] ?? name;
  caret.append(flag);
  return caret;
}

export function editorExtensions(options: IEditorOptions): AnyExtension[] {
  const { provider, me } = options;
  return [
    ...withViews(),
    // Ids come with a person's own edit, never with opening a page. The extension's first pass
    // (onCreate) gave one to every block without it once the page synced, in the read view too,
    // and that write was saved as the reader's. Its other first pass is for a setup that names no
    // provider: the caret below names one.
    UniqueID.extend({ onCreate: null }).configure({
      types: [...BLOCK_TYPES],
      filterTransaction: (transaction) => !isChangeOrigin(transaction),
    }),
    Collaboration.configure({
      document: provider.document,
      field: FRAGMENT,
      ySyncOptions: guardedSync(options.onOutdated),
    }),
    CollaborationCaret.configure({
      provider,
      user: { userId: me.key, name: me.name, color: me.colour } satisfies ICaretUser,
      render: (user) => caretOf(options.caretName(user), caretColourOf(user)),
      selectionRender: (user) => ({
        style: `background-color: color-mix(in srgb, ${caretColourOf(user)} 22%, transparent)`,
      }),
    }),
    Markdown,
    CodeHighlight,
    PageLinkKeys,
    PageEdges.configure({ onEdge: options.onEdge }),
    CollaborationChanges.configure({
      doc: provider.document,
      feed: options.feed,
      me,
      resolve: options.resolve,
      highlights: options.highlights,
      ready: options.ready,
    }),
  ];
}
