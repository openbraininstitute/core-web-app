import { EditorContent, useEditor } from '@tiptap/react';

import { previewExtensions } from '@/features/logbook/editor/extensions';
import { useLivePage } from '@/features/logbook/log/context';
import { Layout, ViewMode } from '@/features/logbook/types';
import { Icon } from '@/ui/molecules/icon';

import type { ISidePaneProps } from '@/features/logbook/types';

function PreviewTab() {
  const { document } = useLivePage();
  const preview = useEditor(
    { extensions: previewExtensions(document), editable: false, immediatelyRender: true },
    [document]
  );
  return (
    <div className="scroll-thin min-h-0 flex-[1_1_0] overflow-y-auto">
      <article className="mx-auto max-w-[760px] pt-4 pr-11 pb-[72px] pl-8 max-md:px-4 max-md:pt-3">
        <EditorContent editor={preview} className="rl-editor rl-editor-read" />
      </article>
    </div>
  );
}

export function SidePane(props: ISidePaneProps) {
  const narrow = props.layout === Layout.Narrow;
  return (
    <section
      className="logbook-card @container/pane relative flex min-h-0 min-w-0 flex-[1_1_0] flex-col overflow-hidden"
      aria-label="Preview"
    >
      {narrow ? null : (
        <header className="flex h-14 flex-none items-center gap-2 border-b border-rule pr-2 pl-5">
          <span className="label-caps">Preview</span>
          <div className="ml-auto flex items-center gap-2">
            {props.editorShut ? (
              <button
                type="button"
                className="inline-flex h-[38px] items-center gap-1.5 rounded-full bg-green-main px-[14px] text-[14px] font-bold text-white"
                onClick={() => props.onMode(ViewMode.Read)}
              >
                <Icon name="check" size={14} stroke={2.6} />
                Close
              </button>
            ) : null}
            {props.canShut ? (
              <button
                type="button"
                className="logbook-icon-btn size-8"
                aria-label="Close the preview"
                title="Close the preview"
                onClick={props.onShut}
              >
                <Icon name="close" size={14} stroke={2.4} />
              </button>
            ) : null}
          </div>
        </header>
      )}
      <PreviewTab />
    </section>
  );
}
