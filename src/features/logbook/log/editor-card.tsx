import { EditorContent } from '@tiptap/react';
import { isNil, isNotNil } from 'es-toolkit';
import { useRef, useState } from 'react';

import { PageKind, ReadOnlyReason } from '@/api/logbook/types';
import { useArtifacts } from '@/features/logbook/api/log-files';
import { useUpdateLog } from '@/features/logbook/api/research-logs';
import { useCollaboration } from '@/features/logbook/collaboration/notices';
import { CONTROL, CONTROL_ICON_ONLY, POPOVER_PANEL } from '@/features/logbook/constants';
import { kindOfBlock } from '@/features/logbook/editor/block-actions';
import { BlockMenu } from '@/features/logbook/editor/block-menu';
import { FormatBar } from '@/features/logbook/editor/format-bar';
import { PageLinkMenu } from '@/features/logbook/editor/page-link-menu';
import { SelectionMenu } from '@/features/logbook/editor/selection-menu';
import { IconTip } from '@/features/logbook/elements/icon-tip';
import { ArtifactIcon } from '@/features/logbook/log/artifact-icon';
import { ArtifactBar, ArtifactView } from '@/features/logbook/log/artifact-view';
import { useLogRail } from '@/features/logbook/log/context';
import { EditorTabs } from '@/features/logbook/log/editor-tabs';
import { InsertMenu } from '@/features/logbook/log/menus';
import { reasonOf } from '@/features/logbook/log/notice';
import { PresenceButton } from '@/features/logbook/log/presence';
import { SaveStatus } from '@/features/logbook/log/save-status';
import { Layout, Menu, NoticeKind, TabKind, ViewMode } from '@/features/logbook/types';
import { Icon } from '@/ui/molecules/icon';
import { Popover, PopoverContent, PopoverTrigger } from '@/ui/molecules/popover';
import { cn } from '@/utils/css-class';

import type { Node as PmNode } from '@tiptap/pm/model';
import type { MouseEvent as ReactMouseEvent } from 'react';
import type { IClock, IEditorTab, ILogShared, ITabRef } from '@/features/logbook/types';

const KIND_NAMES: Readonly<Record<string, string>> = {
  heading: 'heading',
  paragraph: 'paragraph',
  bulletList: 'list',
  orderedList: 'list',
  blockquote: 'quote',
  codeBlock: 'code block',
  table: 'table',
  figure: 'figure',
  entity: 'entity',
  file: 'file',
  callout: 'note',
};

const BANNER = 'm-0 bg-warning-tint px-6 py-2 text-[13px] text-warning-ink';

/** The top of the editor (tabs, toolbar, an open artifact), drawn by the active page. */
export function EditorHead(props: ILogShared) {
  const { editor, layout, menu, setMenu, selection, log } = props;
  const narrow = layout === Layout.Narrow;
  const rejoinAt = useCollaboration(props.notices, (state) => state.rejoinAt);
  const update = useUpdateLog(props.project);
  const files = useArtifacts(props.logId, props.project).data ?? [];
  const rail = useLogRail();
  const artifact = files.find((file) => file.id === props.artifactId) ?? null;
  const title = log?.name ?? 'Research log';
  const main = props.pages.find((page) => page.kind === PageKind.Main);
  const logTab: ITabRef = { kind: TabKind.Page, id: main?.id ?? props.page.id };
  const canRename = isNotNil(log) && props.readOnly !== ReadOnlyReason.ReadAccess;
  const renameLog = (name: string) =>
    update.mutateAsync({ id: props.logId, name }).catch((error: unknown) => {
      props.setNotice({
        kind: NoticeKind.Error,
        title: 'The new name was not saved',
        description: reasonOf(error),
      });
      throw error;
    });
  const tabs: IEditorTab[] = [
    {
      tab: logTab,
      label: title,
      hint: title,
      icon: <Icon name="notebook" size={15} />,
      pinned: true,
      preview: false,
      onRename: canRename ? renameLog : null,
    },
    ...props.artifacts.flatMap((id): IEditorTab[] => {
      const file = files.find((item) => item.id === id);
      if (isNil(file)) return [];
      return [
        {
          tab: { kind: TabKind.Artifact, id },
          label: file.name,
          hint: `${file.name} (${id === props.preview ? 'preview, ' : ''}read-only)`,
          icon: <ArtifactIcon artifact={file} size={20} />,
          pinned: false,
          preview: id === props.preview,
          onRename: null,
        },
      ];
    }),
  ];

  const onLog = isNil(artifact);
  const copied = props.pages.find((page) => page.id === artifact?.pageId);
  const openCopiedPage = isNil(copied) ? null : () => props.onOpenPage(copied);
  const whoWrote = onLog && isNotNil(selection) && rail?.historyShown !== true;

  return (
    <>
      <div className="flex items-end gap-1 rounded-t-[24px] bg-soft pt-2 pr-2 pl-2">
        {narrow ? (
          <IconTip label="Pages, artifacts and history">
            <button
              type="button"
              className="mb-1.5 grid size-9 flex-none place-items-center rounded-full text-primary-9 hover:bg-white"
              aria-label="Open pages, artifacts and history"
              onClick={props.onOpenList}
            >
              <Icon name="menu" size={16} />
            </button>
          </IconTip>
        ) : null}
        <EditorTabs
          tabs={tabs}
          active={isNil(artifact) ? logTab : { kind: TabKind.Artifact, id: artifact.id }}
          page={logTab}
          status={<SaveStatus notices={props.notices} copy={props.copy} iconOnly={narrow} />}
          onSelect={props.onSelectTab}
          onClose={props.onCloseTab}
        />
      </div>
      <header className="flex min-h-14 flex-wrap items-center gap-2 border-b border-rule px-4 py-2.5 max-md:px-2.5">
        {isNotNil(artifact) ? (
          <ArtifactBar artifact={artifact} onOpenPage={openCopiedPage} />
        ) : (
          <>
            <PresenceButton {...props} />
            <Popover
              open={menu === Menu.Insert}
              onOpenChange={(open) => setMenu(open ? Menu.Insert : Menu.None)}
            >
              <IconTip label="Insert: link entities or upload a file" always>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    className={cn(
                      CONTROL,
                      'ml-auto bg-fill-2 text-primary-9 hover:bg-fill-item-hover disabled:cursor-not-allowed disabled:opacity-50',
                      CONTROL_ICON_ONLY
                    )}
                    aria-label="Insert"
                    disabled={isNotNil(props.readOnly) || props.outdated || props.deleted}
                  >
                    <Icon name="plus" size={15} stroke={2.4} />
                    <span className="@max-[420px]/pane:hidden!" data-tip-label>
                      Insert
                    </span>
                  </button>
                </PopoverTrigger>
              </IconTip>
              <PopoverContent
                align="end"
                sideOffset={8}
                collisionPadding={8}
                className={cn(
                  POPOVER_PANEL,
                  'z-71 flex w-[292px] max-w-[calc(100vw-16px)] flex-col p-1.5 text-primary-9'
                )}
                aria-label="Insert"
                onCloseAutoFocus={(event) => {
                  if (menu === Menu.Picker) event.preventDefault();
                }}
              >
                <InsertMenu
                  editor={editor}
                  onClose={() => setMenu(Menu.None)}
                  onPicker={() => setMenu(Menu.Picker)}
                  onNotice={props.setNotice}
                />
              </PopoverContent>
            </Popover>
          </>
        )}
        <IconTip label="Close: back to reading">
          <button
            type="button"
            className={cn(CONTROL, 'bg-green-main text-white shadow-green-btn', CONTROL_ICON_ONLY)}
            aria-label="Close"
            onClick={() => props.onMode(ViewMode.Read)}
          >
            <Icon name="check" size={15} stroke={2.6} />
            <span className="@max-[420px]/pane:hidden!" data-tip-label>
              Close
            </span>
          </button>
        </IconTip>
      </header>
      {onLog ? (
        <FormatBar
          editor={editor}
          disabled={
            isNotNil(props.readOnly) || props.outdated || isNotNil(rejoinAt) || props.deleted
          }
        />
      ) : null}
      {onLog && props.readOnly === ReadOnlyReason.ReadAccess ? (
        <p className={BANNER} role="status">
          You can read this log, not change it.
        </p>
      ) : null}
      {isNotNil(artifact) ? <ArtifactView key={artifact.id} artifact={artifact} /> : null}
      {whoWrote ? (
        <button
          type="button"
          className="absolute right-4 bottom-4 z-6 inline-flex h-9 items-center gap-2 rounded-full bg-primary-9 px-[14px] text-[13px] font-bold text-white shadow-who-wrote"
          onClick={() => props.showHistory(null)}
        >
          <Icon name="clock" size={14} />
          Who wrote this?
        </button>
      ) : null}
    </>
  );
}

/** One page of the log in the scroll area: its own editor, block menu and notices. */
export function PageBody(props: ILogShared) {
  const { editor, mode } = props;
  const body = useRef<HTMLDivElement>(null);
  const [clock, setClock] = useState<IClock | null>(null);
  const rejoinAt = useCollaboration(props.notices, (state) => state.rejoinAt);
  const editing = mode === ViewMode.Edit;
  const blocked = isNotNil(props.readOnly) || props.outdated || isNotNil(rejoinAt) || props.deleted;

  const offsets = useRef<{ doc: unknown; list: number[] }>({ doc: null, list: [] });
  const blockAt = (y: number): number | null => {
    const doc = editor.state.doc;
    if (offsets.current.doc !== doc) {
      const list: number[] = [];
      doc.forEach((_node, offset) => list.push(offset));
      offsets.current = { doc, list };
    }
    const list = offsets.current.list;
    let lo = 0;
    let hi = list.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const dom = editor.view.nodeDOM(list[mid] ?? 0);
      if (!(dom instanceof HTMLElement)) return null;
      const rect = dom.getBoundingClientRect();
      if (y >= rect.top && y < rect.bottom) return list[mid] ?? null;
      if (y < rect.top) hi = mid - 1;
      else lo = mid + 1;
    }
    return list[hi] ?? null;
  };

  const measuredDoc = useRef<PmNode | null>(null);
  const track = (event: ReactMouseEvent<HTMLDivElement>): void => {
    if (
      event.target instanceof Element &&
      isNotNil(event.target.closest('[data-clock], [data-block-handle]'))
    )
      return;
    const host = body.current;
    const from = blockAt(event.clientY);
    const { doc } = editor.state;
    if (isNil(host) || isNil(from) || (clock?.from === from && measuredDoc.current === doc)) return;
    measuredDoc.current = doc;
    const block = doc.nodeAt(from);
    const dom = editor.view.nodeDOM(from);
    if (isNil(block) || !(dom instanceof HTMLElement)) return;
    const rect = dom.getBoundingClientRect();
    const id: unknown = block.attrs['id'];
    setClock({
      id: typeof id === 'string' && id.length > 0 ? id : null,
      from,
      to: from + block.nodeSize,
      top: rect.top - host.getBoundingClientRect().top,
      kind: KIND_NAMES[block.type.name] ?? 'block',
      blockKind: kindOfBlock(block),
      height: rect.height,
      line: Number.parseFloat(getComputedStyle(dom).lineHeight) || rect.height,
    });
  };

  return (
    <div className="flex flex-col" data-page-body>
      {props.deleted ? (
        <p className={BANNER} role="status">
          This section was deleted. What it held stays shown here until you leave it; changes are no
          longer saved.
        </p>
      ) : null}
      {editing && props.outdated ? (
        <p className={cn(BANNER, 'flex items-center gap-3')} role="status">
          <span className="min-w-0 flex-1">
            A newer version of the logbook wrote something on this page. Reload to see all of it and
            keep writing.
          </span>
          <button
            type="button"
            className="flex-none rounded-full border-0 bg-white px-3 py-1 text-[12.5px] font-bold text-primary-9"
            onClick={() => window.location.reload()}
          >
            Reload
          </button>
        </p>
      ) : null}
      {editing &&
      isNotNil(props.readOnly) &&
      props.readOnly !== ReadOnlyReason.ReadAccess &&
      !props.deleted ? (
        <p className={BANNER} role="status">
          The page cannot take changes right now; what you type is kept and sent when it can.
        </p>
      ) : null}
      {editing && isNotNil(rejoinAt) && isNil(props.readOnly) ? (
        <p className={BANNER} role="status">
          The server is busy. The page is shown from this device and joins again by itself soon.
        </p>
      ) : null}
      <div
        ref={body}
        className="relative"
        onMouseMove={editing ? track : undefined}
        onMouseLeave={() => setClock(null)}
      >
        <EditorContent
          editor={editor}
          className={cn('rl-editor', !editing && 'rl-editor-read')}
          data-flags={props.settings.flags}
          onKeyDown={() => setClock(null)}
        />
        {editing ? (
          <>
            <BlockMenu
              editor={editor}
              block={clock}
              disabled={blocked}
              onPicker={() => props.setMenu(Menu.Picker)}
              onNotice={props.setNotice}
            />
            <SelectionMenu editor={editor} />
            <PageLinkMenu editor={editor} pageId={props.page.id} />
          </>
        ) : null}
        {editing && isNotNil(clock) ? (
          <button
            type="button"
            className="absolute right-3 grid size-[26px] place-items-center rounded-full bg-white text-neutral-4 shadow-block-btn hover:text-primary-9"
            data-clock
            style={{ top: clock.top + 2 }}
            aria-label={`History of this ${clock.kind}`}
            title="Who wrote this"
            onClick={() => props.showHistory({ from: clock.from, to: clock.to })}
          >
            <Icon name="clock" size={13} />
          </button>
        ) : null}
      </div>
    </div>
  );
}
