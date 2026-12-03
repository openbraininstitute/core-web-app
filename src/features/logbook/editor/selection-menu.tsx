import { TextSelection } from '@tiptap/pm/state';
import { useEditorState } from '@tiptap/react';
import { BubbleMenu } from '@tiptap/react/menus';
import { useRef, useState } from 'react';

import { FormatTools, LinkTool, TOOL_RULE, Tool } from '@/features/logbook/editor/format-bar';
import {
  activeOf,
  BLOCK_FORMATS,
  INLINE_FORMATS,
  isFormatActive,
  kindLookOf,
  setTextStyle,
  TEXT_STYLES,
  textStyleOf,
} from '@/features/logbook/editor/formats';
import { Format, SelectionPopup } from '@/features/logbook/types';
import useOnClickOutside from '@/hooks/useOnClickOutside';
import { Icon } from '@/ui/molecules/icon';
import { cn } from '@/utils/css-class';

import type { EditorState } from '@tiptap/pm/state';
import type { Editor } from '@tiptap/react';
import type { IFormat, TFormat, TSelectionPopup } from '@/features/logbook/types';

const OPTIONS = { placement: 'top', offset: 8 } as const;

const pick = (keys: readonly TFormat[]): readonly IFormat[] =>
  keys.flatMap((key) => INLINE_FORMATS.filter((format) => format.key === key));
const MARKS = pick([Format.Bold, Format.Strike, Format.Italic, Format.Underline]);
const CODE = pick([Format.Code]);

const SURFACE =
  'rounded-2xl bg-white p-1.5 shadow-[0_6px_24px_rgba(0,39,102,0.16),0_0_0_1px_rgba(0,39,102,0.06)]';
const PANEL = cn(SURFACE, 'absolute top-full z-1 mt-2');
const OPTION =
  'flex h-9 w-full cursor-pointer items-center gap-3 rounded-[10px] border-0 bg-transparent px-2.5 text-left text-[14px] whitespace-nowrap text-primary-9 hover:bg-fill-2 aria-pressed:bg-fill-2';

const shows = ({ editor, state }: { readonly editor: Editor; readonly state: EditorState }) => {
  const { selection, doc } = state;
  return (
    editor.isEditable &&
    selection instanceof TextSelection &&
    doc.textBetween(selection.from, selection.to).trim().length > 0 &&
    !isFormatActive(editor, Format.CodeBlock)
  );
};

/** The bar over selected text. Its menus open inside the bar: BubbleMenu hides when focus goes outside the editor's element, as a portaled menu would make it. */
export function SelectionMenu({ editor }: { readonly editor: Editor }) {
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      active: activeOf(e),
      style: textStyleOf(e),
      empty: e.state.selection.empty,
    }),
  });
  const bar = useRef<HTMLDivElement>(null);
  const [popup, setPopup] = useState<TSelectionPopup>(SelectionPopup.None);
  if (state.empty && popup !== SelectionPopup.None) setPopup(SelectionPopup.None);
  const toggle = (next: TSelectionPopup): void =>
    setPopup((now) => (now === next ? SelectionPopup.None : next));
  useOnClickOutside(bar, () => setPopup(SelectionPopup.None));

  return (
    <BubbleMenu
      editor={editor}
      options={OPTIONS}
      shouldShow={shows}
      className="z-30"
      role="toolbar"
      aria-label="Format the selection"
    >
      <div ref={bar} className={cn(SURFACE, 'relative flex items-center gap-0.5')}>
        <button
          type="button"
          className="inline-flex h-9 flex-none cursor-pointer items-center gap-1 rounded-[10px] border-0 bg-transparent pr-1.5 pl-2.5 text-[15px] font-semibold text-primary-9 hover:bg-fill-2 aria-expanded:bg-fill-2"
          aria-label="Text style"
          aria-expanded={popup === SelectionPopup.Style}
          title="Text style"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => toggle(SelectionPopup.Style)}
        >
          {kindLookOf(state.style).glyph}
          <Icon name="chevronDown" size={14} stroke={2.4} />
        </button>
        <span className={TOOL_RULE} />
        <FormatTools editor={editor} formats={MARKS} active={state.active} disabled={false} large />
        <LinkTool editor={editor} pressed={state.active[Format.Link]} disabled={false} large />
        <FormatTools editor={editor} formats={CODE} active={state.active} disabled={false} large />
        <span className={TOOL_RULE} />
        <Tool
          label="Lists, quote and code block"
          icon="grid"
          pressed={popup === SelectionPopup.Blocks}
          disabled={false}
          large
          onRun={() => toggle(SelectionPopup.Blocks)}
        />
        {popup === SelectionPopup.Style ? (
          // biome-ignore lint/a11y/useSemanticElements: a group of toggle buttons, not a form fieldset
          <div className={cn(PANEL, 'left-0 w-[168px]')} role="group" aria-label="Text style">
            {TEXT_STYLES.map(({ style, label, glyph }) => (
              <button
                key={style}
                type="button"
                aria-pressed={style === state.style}
                className={OPTION}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  setTextStyle(editor, style);
                  setPopup(SelectionPopup.None);
                }}
              >
                <span className="w-6 flex-none text-[14px] font-semibold">{glyph}</span>
                {label}
              </button>
            ))}
          </div>
        ) : null}
        {popup === SelectionPopup.Blocks ? (
          // biome-ignore lint/a11y/useSemanticElements: a group of toggle buttons, not a form fieldset
          <div className={cn(PANEL, 'right-0 w-[188px]')} role="group" aria-label="Block kinds">
            {BLOCK_FORMATS.map((format) => (
              <button
                key={format.key}
                type="button"
                aria-pressed={state.active[format.key]}
                className={OPTION}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  format.run(editor);
                  setPopup(SelectionPopup.None);
                }}
              >
                <span className="flex w-6 flex-none">
                  <Icon name={format.icon} size={18} stroke={2} />
                </span>
                {format.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </BubbleMenu>
  );
}
