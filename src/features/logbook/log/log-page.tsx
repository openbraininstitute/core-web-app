import { useQueryClient } from '@tanstack/react-query';
import { useEditor } from '@tiptap/react';
import { clamp, isNil, isNotNil } from 'es-toolkit';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { createPortal, flushSync } from 'react-dom';
import { match, P } from 'ts-pattern';

import { PageKind, ReadOnlyReason } from '@/api/logbook/types';
import { useAppNotification } from '@/components/notification';
import { PaneSideResizeHandle, ShutPaneBar } from '@/features/circuit-viewer/pane-resize-handle';
import { writersQuery } from '@/features/logbook/api/writers';
import { peerActor, personActor, resolveActor } from '@/features/logbook/collaboration/actors';
import { useCoolWhenAcked, usePauseWhenHidden } from '@/features/logbook/collaboration/idle';
import { useRejoin } from '@/features/logbook/collaboration/rejoin';
import { NOTICE_SECONDS, PANE_FLOOR, PANE_SHUT_BELOW } from '@/features/logbook/constants';
import { editorExtensions } from '@/features/logbook/editor/extensions';
import { insertAfterBlock } from '@/features/logbook/editor/insert';
import { Latest } from '@/features/logbook/helpers';
import { ArtifactsTab } from '@/features/logbook/log/artifacts-tab';
import { EntityPickerContext, useLivePage, useLogRail } from '@/features/logbook/log/context';
import { EditorCard } from '@/features/logbook/log/editor-card';
import { EntitiesTab } from '@/features/logbook/log/entities-tab';
import { EntityGridPicker } from '@/features/logbook/log/entity-grid-picker';
import { HistoryTab } from '@/features/logbook/log/history-tab';
import { useNotifySettings } from '@/features/logbook/log/notify-settings';
import { ReadCard } from '@/features/logbook/log/read-card';
import { SidePane } from '@/features/logbook/log/side-pane';
import { AgentToast, PageEditToast, ToastStack } from '@/features/logbook/log/toasts';
import { takeSeed } from '@/features/logbook/log/ui-state';
import { Layout, Menu, MobileTab, RailTab, SplitShut, ViewMode } from '@/features/logbook/types';

import type {
  IActor,
  ILogPageProps,
  ILogShared,
  INotice,
  IPickedEntity,
  ISelection,
  TMenu,
  TMobileTab,
  TOpenEntityPicker,
  TSplitShut,
} from '@/features/logbook/types';

export function LogPage(props: ILogPageProps) {
  const { me, log, layout, mode, notices, feed, logId, copy, shown, keepMs, onCool } = props;
  const pageId = props.page.id;
  const provider = useLivePage();
  usePauseWhenHidden(provider);
  const unsent = useCallback((): boolean => {
    const { readOnly } = notices.snapshot();
    return (
      (isNil(readOnly) || readOnly === ReadOnlyReason.UnsavedLimit) && provider.hasUnsyncedChanges
    );
  }, [notices, provider]);
  const cool = useCallback(() => onCool(pageId), [onCool, pageId]);
  useCoolWhenAcked(unsent, keepMs, cool);

  useEffect(() => {
    let last = notices.snapshot().savedAt;
    return notices.subscribe(() => {
      const at = notices.snapshot().savedAt;
      if (at === last) return;
      last = at;
      copy.markClean(provider);
    });
  }, [notices, copy, provider]);
  const narrow = layout === Layout.Narrow;
  const meActor = useMemo(() => personActor(me.userId, me.name), [me.userId, me.name]);
  const [settings] = useNotifySettings();
  const [liveSettings] = useState(() => new Latest(settings));
  useLayoutEffect(() => liveSettings.set(settings), [liveSettings, settings]);

  const { awareness } = provider;
  if (isNil(awareness)) throw new Error('The live page has no awareness');
  useEffect(() => {
    if (!shown) awareness.setLocalStateField('cursor', null);
  }, [shown, awareness]);
  const queries = useQueryClient();
  const [written, setWritten] = useState<ReadonlyMap<number, IActor>>(() => new Map());
  const asked = useRef(new Set<number>());
  const learnWriters = useCallback(
    (clientIds: readonly number[]): void => {
      const wanted = clientIds.filter(
        (id) => id !== provider.document.clientID && !asked.current.has(id)
      );
      if (wanted.length === 0) return;
      for (const id of wanted) asked.current.add(id);
      queries
        .fetchQuery(
          writersQuery(
            props.project,
            pageId,
            wanted.toSorted((a, b) => a - b)
          )
        )
        .then(({ items }) => {
          if (items.length === 0) return;
          setWritten((known) => {
            const next = new Map(known);
            for (const item of items) next.set(item.clientId, peerActor(item));
            return next;
          });
        })
        .catch(() => {
          for (const id of wanted) asked.current.delete(id);
        });
    },
    [queries, provider, props.project, pageId]
  );
  const resolve = useCallback(
    (clientId: number) =>
      clientId === provider.document.clientID
        ? meActor
        : resolveActor(clientId, {
            awareness,
            peers: () => notices.snapshot().peers,
            agents: () => notices.snapshot().agents,
            written: (id) => {
              const announced = notices.writerOf(id);
              return isNil(announced) ? written.get(id) : peerActor(announced);
            },
          }),
    [provider, awareness, notices, meActor, written]
  );
  const [liveResolve] = useState(() => new Latest(resolve));
  useLayoutEffect(() => liveResolve.set(resolve), [liveResolve, resolve]);

  const editor = useEditor(
    {
      extensions: editorExtensions({
        provider,
        me: meActor,
        feed,
        resolve: (clientId) => liveResolve.get()(clientId),
        caretName: (user) => {
          const peer = notices.snapshot().peers.find((p) => p.userId === user['userId']);
          return peer?.label ?? 'Someone';
        },
        highlights: () => liveSettings.get().highlights,
        ready: () => provider.isSynced,
        onOutdated: () => notices.outdated(),
      }),
      editable: mode === ViewMode.Edit,
      shouldRerenderOnTransaction: false,
      immediatelyRender: true,
    },
    [provider]
  );

  const isMain = props.page.kind === PageKind.Main;
  useEffect(() => {
    const seed = (): void => {
      if (!isMain || provider.document.getXmlFragment('default').length > 0 || !takeSeed(logId))
        return;
      editor.commands.setContent(`# ${log?.name ?? 'Untitled log'}\n\n`, {
        contentType: 'markdown',
      });
    };
    if (provider.isSynced) seed();
    provider.on('synced', seed);
    return () => {
      provider.off('synced', seed);
    };
  }, [provider, editor, logId, log?.name, isMain]);

  const readOnly = useSyncExternalStore(notices.subscribe, () => notices.snapshot().readOnly);
  useRejoin(provider, notices);
  const rejoinAt = useSyncExternalStore(notices.subscribe, () => notices.snapshot().rejoinAt);
  const outdated = useSyncExternalStore(notices.subscribe, () => notices.snapshot().outdated);
  const canEdit =
    mode === ViewMode.Edit && isNil(readOnly) && isNil(rejoinAt) && !outdated && !props.deleted;
  useEffect(() => {
    editor.setEditable(canEdit);
  }, [editor, canEdit]);

  const [menu, setMenu] = useState<TMenu>(Menu.None);
  const [pickTarget, setPickTarget] = useState<((entity: IPickedEntity) => void) | null>(null);
  const openEntityPicker = useCallback<TOpenEntityPicker>((onPick) => {
    setPickTarget(() => onPick);
    setMenu(Menu.Picker);
  }, []);
  const changeMenu = useCallback((next: TMenu): void => {
    setPickTarget(null);
    setMenu(next);
  }, []);
  const insertEntities = (entities: readonly IPickedEntity[]): void => {
    insertAfterBlock(
      editor,
      entities.map((entity) => ({
        type: 'entity',
        attrs: { label: entity.name, type: entity.type, entityId: entity.id },
      }))
    );
  };
  const [split, setSplit] = useState(0.5);
  const [splitShut, setSplitShut] = useState<TSplitShut>(SplitShut.None);
  const rail = useLogRail();
  const [mTab, setMTab] = useState<TMobileTab>(MobileTab.Write);
  const [selection, setSelection] = useState<ISelection | null>(null);
  const notification = useAppNotification();
  const setNotice = useCallback(
    (notice: INotice): void =>
      notification.open({
        key: `logbook-notice:${notice.kind}`,
        type: notice.kind,
        message: notice.title,
        description: notice.description,
        duration: NOTICE_SECONDS[notice.kind],
        placement: 'bottomRight',
      }),
    [notification]
  );
  const splitRef = useRef<HTMLDivElement>(null);
  const { onOpenArtifact, onMode } = props;
  const openArtifact = useCallback(
    (id: string): void => {
      onOpenArtifact(id);
      // An artifact opens as a tab of the editor strip, which only the edit view has.
      onMode(ViewMode.Edit);
      setMTab(MobileTab.Write);
      setSplitShut((shut) => (shut === SplitShut.Editor ? SplitShut.None : shut));
      rail?.close();
    },
    [onOpenArtifact, onMode, rail]
  );

  useEffect(() => {
    const onSelection = (): void => {
      const { from, to } = editor.state.selection;
      if (to > from) setSelection({ from, to });
      else if (editor.isFocused) setSelection(null);
    };
    editor.on('selectionUpdate', onSelection);
    return () => {
      editor.off('selectionUpdate', onSelection);
    };
  }, [editor]);

  const showHistory = useCallback(
    (range: ISelection | null): void => {
      if (isNotNil(range)) setSelection(range);
      rail?.show(RailTab.History);
    },
    [rail]
  );

  const flash = useCallback(
    (from: number, to: number): void => {
      changeMenu(Menu.None);
      rail?.close();
      const size = editor.state.doc.content.size;
      const start = clamp(from, 1, size);
      const end = clamp(to, 1, size);
      editor.chain().setTextSelection({ from: start, to: end }).scrollIntoView().focus().run();
      if (editor.isEditable) return;
      // A read-only view draws no selection it does not own: show the range with the browser's own.
      const a = editor.view.domAtPos(start);
      const b = editor.view.domAtPos(end);
      document.getSelection()?.setBaseAndExtent(a.node, a.offset, b.node, b.offset);
    },
    [changeMenu, editor, rail]
  );

  const { artifactId, page, onOpenPage } = props;
  const showBlock = useCallback(
    (at: number): void => {
      const { doc } = editor.state;
      if (at > doc.content.size || doc.nodeAt(at)?.type.name !== 'entity') return;
      flushSync(() => {
        if (isNotNil(artifactId)) onOpenPage(page);
        setMTab(MobileTab.Write);
        setSplitShut((shut) => (shut === SplitShut.Editor ? SplitShut.None : shut));
        rail?.close();
      });
      editor.commands.setNodeSelection(at);
      const block = editor.view.nodeDOM(at);
      if (block instanceof HTMLElement) block.scrollIntoView({ block: 'center' });
    },
    [editor, rail, artifactId, page, onOpenPage]
  );

  // The scan config's grab bar: it stays beside a shut pane, so dragging back opens it again.
  const dragSplit = (left: number): void => {
    const width = splitRef.current?.getBoundingClientRect().width;
    if (isNil(width)) return;
    const shut = match({ left, right: width - left })
      .with({ left: P.number.lt(PANE_SHUT_BELOW) }, () => SplitShut.Editor)
      .with({ right: P.number.lt(PANE_SHUT_BELOW) }, () => SplitShut.Side)
      .otherwise(() => SplitShut.None);
    setSplitShut(shut);
    if (shut === SplitShut.None) setSplit(clamp(left, PANE_FLOOR, width - PANE_FLOOR) / width);
  };

  const shared: ILogShared = {
    ...props,
    editor,
    meActor,
    resolve,
    settings,
    menu,
    setMenu: changeMenu,
    selection,
    setSelection,
    showHistory,
    flash,
    setNotice,
    openArtifact,
    readOnly,
    outdated,
    learnWriters,
    awarenessStates: () => awareness.getStates(),
  };

  // Only the page on screen fills the rail; warm pages kept behind it stay out.
  const railPane =
    shown && isNotNil(rail?.slot)
      ? match(rail.tab)
          .with(RailTab.History, () =>
            createPortal(<HistoryTab {...shared} />, rail.slot as HTMLElement)
          )
          .with(RailTab.Artifacts, () =>
            createPortal(
              <ArtifactsTab active={props.artifactId} onOpen={openArtifact} />,
              rail.slot as HTMLElement
            )
          )
          .with(RailTab.Entities, () =>
            createPortal(
              <EntitiesTab editor={editor} onShow={showBlock} />,
              rail.slot as HTMLElement
            )
          )
          .with(RailTab.Pages, () => null)
          .exhaustive()
      : null;

  const overlays = (
    <>
      {railPane}
      {menu === Menu.Picker ? (
        <EntityGridPicker
          multiple={isNil(pickTarget)}
          onPick={(entities) => {
            const [first] = entities;
            if (isNil(pickTarget)) insertEntities(entities);
            else if (isNotNil(first)) pickTarget(first);
          }}
          onClose={() => changeMenu(Menu.None)}
        />
      ) : null}
      <ToastStack narrow={narrow}>
        <AgentToast
          feed={feed}
          settings={settings}
          me={me}
          onShow={(change) => flash(change.from, change.to)}
        />
        {shown && isNotNil(rail) ? (
          <PageEditToast
            edits={rail.edits}
            pages={props.pages}
            settings={settings}
            me={me}
            onOpen={props.onOpenPage}
          />
        ) : null}
      </ToastStack>
    </>
  );

  if (mode === ViewMode.Read)
    return (
      <>
        <ReadCard {...shared} />
        {overlays}
      </>
    );

  const editorShut = splitShut === SplitShut.Editor && !narrow;
  const sideShut = splitShut === SplitShut.Side && !narrow;
  const sideVisible = narrow ? mTab !== MobileTab.Write : !sideShut;
  const bothOpen = !editorShut && !sideShut && !narrow;

  return (
    <EntityPickerContext.Provider value={canEdit ? openEntityPicker : null}>
      <div
        ref={splitRef}
        className="flex min-w-0 flex-1 flex-row gap-0 data-[narrow=true]:flex-col data-[narrow=true]:gap-2"
        data-narrow={narrow}
      >
        {editorShut ? (
          <ShutPaneBar upright title="Editor" onOpen={() => setSplitShut(SplitShut.None)} />
        ) : (
          <EditorCard
            {...shared}
            style={match({ narrow, bothOpen })
              .with({ narrow: true }, () =>
                mTab === MobileTab.Write ? { flex: '1 1 0' } : { flex: '0 0 auto' }
              )
              .with({ bothOpen: true }, () => ({ flex: `0 0 calc(${split * 100}% - 8px)` }))
              .otherwise(() => ({ flex: '1 1 0' }))}
            mTab={mTab}
            setMTab={setMTab}
            canShut={bothOpen}
            onShut={() => setSplitShut(SplitShut.Editor)}
          />
        )}
        {narrow ? null : (
          <div className="relative w-4 flex-none">
            <div className="absolute inset-y-0 left-2">
              <PaneSideResizeHandle containerRef={splitRef} minWidth={0} onResize={dragSplit} />
            </div>
          </div>
        )}
        {match({ sideOpen: sideVisible && shown, sideShut })
          .with({ sideOpen: true }, () => (
            <SidePane
              {...shared}
              editorShut={editorShut}
              canShut={bothOpen}
              onShut={() => setSplitShut(SplitShut.Side)}
            />
          ))
          .with({ sideShut: true }, () => (
            <ShutPaneBar upright title="Preview" onOpen={() => setSplitShut(SplitShut.None)} />
          ))
          .otherwise(() => null)}
      </div>
      {overlays}
    </EntityPickerContext.Provider>
  );
}
