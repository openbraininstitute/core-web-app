import { HocuspocusProviderWebsocketComponent, HocuspocusRoom } from '@hocuspocus/provider-react';
import { isNil, isNotNil } from 'es-toolkit';
import { LayoutGroup, motion, useReducedMotion } from 'motion/react';
import { useSession } from 'next-auth/react';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { flushSync } from 'react-dom';

import { CollaborationNotice, PageKind, ProblemType } from '@/api/logbook/types';
import { collaborationUrl } from '@/api/logbook/utils';
import { SPRING_UNFOLD } from '@/constants/motion';
import { useArtifacts } from '@/features/logbook/api/log-files';
import { usePages, useRefreshPages } from '@/features/logbook/api/pages';
import { ChangeFeed } from '@/features/logbook/collaboration/changes';
import { acquireCopy, releaseCopy } from '@/features/logbook/collaboration/local-copy';
import { CollaborationNotices } from '@/features/logbook/collaboration/notices';
import { RetryableRefusal } from '@/features/logbook/collaboration/rejoin';
import {
  PAGE_GUESS_PX,
  SHEET_GAP_PX,
  SHEET_GUESS_PX,
  SHEET_PAD_PX,
} from '@/features/logbook/constants';
import { focusPageEdge } from '@/features/logbook/editor/page-edges';
import { LinesSkeleton, PageSkeleton } from '@/features/logbook/elements/skeletons';
import { Latest } from '@/features/logbook/helpers';
import { usePageEditNotice } from '@/features/logbook/hooks/use-page-edit-notice';
import { LogContext, useLogRail } from '@/features/logbook/log/context';
import { LogPage } from '@/features/logbook/log/log-page';
import {
  closeArtifact,
  coolPage,
  EMPTY_STACK,
  keepMsOf,
  nearStack,
  openArtifact,
  previewArtifact,
  sectionsOf,
  showPages,
  withMember,
} from '@/features/logbook/log/page-stack';
import { PAGE_HEIGHT_VAR, PageWatch, SHEET_HEIGHT_VAR } from '@/features/logbook/log/page-watch';
import { LogIntro, ReadHeader } from '@/features/logbook/log/read-card';
import { navigate, pathOf } from '@/features/logbook/router';
import { CaretAt, Layout, PageEdge, TabKind, ViewMode } from '@/features/logbook/types';
import { getClientSession } from '@/hooks/session';
import { cn } from '@/utils/css-class';

import type { Editor } from '@tiptap/react';
import type { CSSProperties } from 'react';
import type { IPage } from '@/api/logbook/types';
import type { LocalCopy } from '@/features/logbook/collaboration/local-copy';
import type {
  IAskedPage,
  ILogViewProps,
  IPageStack,
  IPageViewProps,
  IPendingFocus,
  IRefusedJoin,
  IShowOptions,
  IStackChrome,
  ITabRef,
  TPageEdge,
} from '@/features/logbook/types';

const sessionToken = async (): Promise<string> => (await getClientSession())?.accessToken ?? '';

function useLocalCopy(pageId: string | undefined, userId: string): LocalCopy | null {
  const [copy, setCopy] = useState<LocalCopy | null>(null);
  useEffect(() => {
    if (isNil(pageId)) return;
    let shown = true;
    void acquireCopy(pageId, userId).then((loaded) => {
      if (shown) setCopy(loaded);
    });
    return () => {
      shown = false;
      setCopy(null);
      releaseCopy(pageId, userId);
    };
  }, [pageId, userId]);
  return copy;
}

const SHEET_GAP_STYLE: CSSProperties = { gap: SHEET_GAP_PX };
const SHEET_STYLE: CSSProperties = {
  minHeight: `var(${SHEET_HEIGHT_VAR}, ${SHEET_GUESS_PX}px)`,
};
const SHEET_CONTENT_STYLE: CSSProperties = { paddingBlock: SHEET_PAD_PX };

const OPENING =
  'logbook-card flex flex-1 flex-col items-center justify-center gap-2 p-8 text-center';

function PagePlaceholder() {
  return (
    <div
      className="overflow-hidden px-[60px] py-5"
      style={{ height: `var(${PAGE_HEIGHT_VAR}, ${PAGE_GUESS_PX}px)` }}
      aria-busy="true"
    >
      <LinesSkeleton count={5} />
    </div>
  );
}

/** The open log as one scroll of pages; a page near the screen has its own editor and socket. */
export function LogView(props: ILogViewProps) {
  const { project, logId, pageId, layout, mode, onMode } = props;
  const narrow = layout === Layout.Narrow;
  const editing = mode === ViewMode.Edit;
  const reduce = useReducedMotion();
  const pages = usePages(logId, project);
  const list = useMemo(() => pages.data ?? [], [pages.data]);
  const files = useArtifacts(logId, project).data;
  const [watch] = useState(() => new PageWatch());
  const sight = useSyncExternalStore(watch.subscribe, watch.snapshot, watch.snapshot);
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  useLayoutEffect(() => watch.attach(scroller), [watch, scroller]);

  const [held, setStack] = useState<IPageStack>(EMPTY_STACK);
  const stack = nearStack(held, sight.near);
  if (stack !== held) setStack(stack);
  const [placed, setPlaced] = useState<readonly IPage[]>([]);
  const sections = sectionsOf(list, placed, stack.live);
  if (sections !== placed) setPlaced(sections);
  const order = useMemo(() => sections.map((page) => page.id), [sections]);
  useLayoutEffect(() => watch.setOrder(order), [watch, order]);

  const [focused, setFocused] = useState<string | null>(null);
  const [lastActive, setLastActive] = useState<string | null>(null);
  const [ready, setReady] = useState<ReadonlySet<string>>(() => new Set());
  const wanted = isNotNil(focused) && sight.near.includes(focused) ? focused : sight.reading;
  const activeId =
    [wanted, lastActive, stack.live[0]].find(
      (id): id is string => isNotNil(id) && stack.live.includes(id) && ready.has(id)
    ) ?? null;
  if (activeId !== lastActive) setLastActive(activeId);

  const cool = useCallback((pageId: string): void => setStack((now) => coolPage(now, pageId)), []);

  const rail = useLogRail();
  const [liveRail] = useState(() => new Latest(rail));
  useLayoutEffect(() => liveRail.set(rail), [liveRail, rail]);
  const [head, setHead] = useState<HTMLElement | null>(null);
  const [overlay, setOverlay] = useState<HTMLElement | null>(null);

  const revealEditor = useCallback((): void => liveRail.get()?.close(), [liveRail]);
  const chrome = useMemo<IStackChrome>(
    () => ({ head, overlay, onRevealEditor: revealEditor }),
    [head, overlay, revealEditor]
  );

  const mainId = sections.find((page) => page.kind === PageKind.Main)?.id ?? null;
  const written = useRef<string | null | undefined>(undefined);
  const asked = useRef<IAskedPage | null>(null);
  const refreshPages = useRefreshPages(logId);
  const fetchedAt = Math.max(pages.dataUpdatedAt, pages.errorUpdatedAt);
  const hasPages = sections.length > 0;
  useEffect(() => {
    if (!hasPages || pageId === written.current) return;
    const found = isNil(pageId) || order.includes(pageId);
    if (!found && asked.current?.pageId !== pageId) {
      asked.current = { pageId, at: fetchedAt };
      refreshPages();
      return;
    }
    if (!found && fetchedAt <= (asked.current?.at ?? 0)) return;
    asked.current = null;
    written.current = pageId;
    const target = found ? pageId : mainId;
    if (isNotNil(target)) watch.scrollTo(target);
  }, [watch, hasPages, pageId, order, mainId, fetchedAt, refreshPages]);
  useEffect(() => {
    if (written.current === undefined) return;
    const target = sections.find((page) => page.id === wanted);
    if (isNil(target)) return;
    const next = target.kind === PageKind.Main ? null : target.id;
    if (next === written.current) return;
    written.current = next;
    navigate(pathOf(project, logId, next), true);
  }, [wanted, sections, project, logId]);

  // Revealing the editor shuts the rail drawer on a narrow screen: a preview keeps it open.
  const openPage = (target: IPage, options?: IShowOptions): void => {
    flushSync(() => {
      setStack(showPages);
      if (options?.preview !== true) revealEditor();
    });
    setFocused(null);
    watch.scrollTo(target.id);
  };
  const edits = rail?.edits;
  useEffect(() => {
    edits?.show(activeId);
  }, [edits, activeId]);
  useEffect(() => () => edits?.clear(), [edits]);

  const onOpenArtifact = useCallback(
    (id: string, options?: IShowOptions): void => {
      setStack((now) => (options?.preview ? previewArtifact(now, id) : openArtifact(now, id)));
      // An artifact opens as a tab of the editor strip, which only the edit view has.
      onMode(ViewMode.Edit);
      if (options?.preview !== true) revealEditor();
    },
    [onMode, revealEditor]
  );
  const onSelectTab = (tab: ITabRef): void =>
    setStack((now) => (tab.kind === TabKind.Artifact ? openArtifact(now, tab.id) : showPages(now)));
  const onCloseTab = (tab: ITabRef): void => {
    if (tab.kind === TabKind.Artifact) setStack((now) => closeArtifact(now, tab.id));
  };

  const editors = useRef(new Map<string, Editor>());
  const pendingFocus = useRef<IPendingFocus | null>(null);
  const [liveOrder] = useState(() => new Latest<readonly string[]>([]));
  useLayoutEffect(() => {
    liveOrder.set(order);
    if (!order.includes(pendingFocus.current?.pageId ?? '')) pendingFocus.current = null;
  }, [liveOrder, order]);
  const onFocusPage = useCallback((pageId: string): void => {
    if (pendingFocus.current?.pageId !== pageId) pendingFocus.current = null;
    setFocused(pageId);
  }, []);
  const onEditor = useCallback((pageId: string, editor: Editor | null): void => {
    setReady((now) => withMember(now, pageId, isNotNil(editor)));
    if (isNil(editor)) {
      editors.current.delete(pageId);
      return;
    }
    editors.current.set(pageId, editor);
    const pending = pendingFocus.current;
    if (pending?.pageId !== pageId) return;
    pendingFocus.current = null;
    focusPageEdge(editor, pending.at);
  }, []);
  const onEdge = useCallback(
    (pageId: string, edge: TPageEdge): boolean => {
      const ids = liveOrder.get();
      const at = ids.indexOf(pageId);
      const next = ids[edge === PageEdge.After ? at + 1 : at - 1];
      if (at < 0 || isNil(next)) return false;
      const where = edge === PageEdge.After ? CaretAt.Start : CaretAt.End;
      const editor = editors.current.get(next);
      if (isNotNil(editor)) focusPageEdge(editor, where);
      else {
        pendingFocus.current = { pageId: next, at: where };
        watch.scrollTo(next);
      }
      return true;
    },
    [liveOrder, watch]
  );

  if (pages.isPending) return <PageSkeleton />;
  if (pages.isError && isNil(pages.data))
    return (
      <section className={OPENING}>
        <h2 className="text-[22px] font-bold">This log cannot be opened</h2>
        <p className="max-w-[380px] text-[15px] leading-normal text-neutral-4">
          {pages.error.message}
        </p>
        <button type="button" className="logbook-btn-navy" onClick={props.onBack}>
          All research logs
        </button>
      </section>
    );
  if (!hasPages)
    return (
      <section className={OPENING}>
        <h2 className="text-[22px] font-bold">Nothing written yet</h2>
        <p className="max-w-[380px] text-[15px] leading-normal text-neutral-4">
          This log is empty. It opens here once someone writes in it.
        </p>
        <button type="button" className="logbook-btn-navy" onClick={props.onBack}>
          All research logs
        </button>
      </section>
    );

  const artifactShown =
    editing && isNotNil(files) && files.some((file) => file.id === stack.artifactId);
  const listed = new Set(list.map((page) => page.id));

  return (
    <>
      <div className="flex min-w-0 flex-1">
        <section
          className="logbook-card @container/pane relative z-2 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
          aria-label={editing ? 'Editor' : (props.log?.name ?? 'Research log')}
        >
          <LayoutGroup>
            {editing ? <div ref={setHead} className="contents" /> : <ReadHeader {...props} />}
            <motion.div
              layout={editing ? false : 'position'}
              transition={reduce ? { duration: 0 } : SPRING_UNFOLD}
              className={cn(
                'flex min-h-0 flex-1 flex-col',
                !editing && 'border-t border-rule',
                artifactShown && 'hidden'
              )}
            >
              <div
                ref={setScroller}
                className="scroll-thin relative isolate min-h-0 flex-1 overflow-y-auto bg-neutral-1"
                data-testid="logbook-pages"
              >
                <div
                  className="mx-auto flex flex-col px-6 pt-6 pb-16 data-[read=true]:max-w-[840px] data-[narrow=true]:px-2 data-[narrow=true]:pt-3"
                  style={SHEET_GAP_STYLE}
                  data-read={!editing}
                  data-narrow={narrow}
                >
                  {sections.map((page) => (
                    <section
                      key={page.id}
                      className="relative isolate bg-white shadow-seg-on"
                      style={SHEET_STYLE}
                      data-page-id={page.id}
                      aria-label={page.title}
                    >
                      <div
                        className="flex flex-col data-[read=true]:px-12 data-[narrow=true]:data-[read=true]:px-5"
                        style={SHEET_CONTENT_STYLE}
                        data-read={!editing}
                        data-narrow={narrow}
                        data-sheet-content
                      >
                        {!editing && page.kind === PageKind.Main ? (
                          <LogIntro log={props.log} />
                        ) : null}
                        {page.kind === PageKind.Section ? (
                          <h2
                            className="m-0 mr-12 mb-2 ml-[60px] text-[12.5px] font-semibold text-primary-9 data-[read=true]:mx-0 data-[read=true]:mb-3"
                            data-read={!editing}
                          >
                            {page.title}
                          </h2>
                        ) : null}
                        {stack.live.includes(page.id) ? (
                          <PageView
                            {...props}
                            page={page}
                            pages={list}
                            deleted={!listed.has(page.id)}
                            shown={sight.near.includes(page.id)}
                            active={page.id === activeId}
                            keepMs={keepMsOf(
                              stack,
                              page.id,
                              sight.near,
                              activeId,
                              !listed.has(page.id)
                            )}
                            onCool={cool}
                            artifacts={stack.artifacts}
                            artifactId={stack.artifactId}
                            preview={stack.preview}
                            chrome={chrome}
                            onOpenPage={openPage}
                            onOpenArtifact={onOpenArtifact}
                            onSelectTab={onSelectTab}
                            onCloseTab={onCloseTab}
                            onFocusPage={onFocusPage}
                            onEditor={onEditor}
                            onEdge={onEdge}
                          />
                        ) : (
                          <PagePlaceholder />
                        )}
                      </div>
                    </section>
                  ))}
                </div>
              </div>
            </motion.div>
          </LayoutGroup>
        </section>
      </div>
      <div ref={setOverlay} className="contents" />
    </>
  );
}

function PageView(props: IPageViewProps) {
  const { project, logId, page, shown, onCool } = props;
  const copy = useLocalCopy(page.id, props.me.userId);
  const refreshPages = useRefreshPages(logId);
  const pageEdited = usePageEditNotice(logId, project, props.me.userId);
  const [notices] = useState(() => new CollaborationNotices());
  const [feed] = useState(() => new ChangeFeed());
  const [openedAt] = useState(() => new Date().toISOString());
  const { data: session } = useSession();
  const [refused, setRefused] = useState<IRefusedJoin | null>(null);
  const blocked =
    isNotNil(refused) &&
    (refused.reason !== ProblemType.Unauthenticated ||
      refused.token === (session?.accessToken ?? ''));
  const sentToken = useRef('');
  const joinToken = useCallback(async (): Promise<string> => {
    sentToken.current = await sessionToken();
    return sentToken.current;
  }, []);
  const context = useMemo(() => ({ project, logId }), [project, logId]);
  useEffect(() => {
    if (blocked && !shown) onCool(page.id);
  }, [blocked, shown, onCool, page.id]);

  if (blocked)
    return (
      <p className="m-0 px-[60px] py-5 text-[15px] leading-normal text-neutral-4" role="alert">
        This page cannot be opened. The live page refused this sign-in ({refused.reason}).
      </p>
    );
  if (isNil(copy) || copy.document.isDestroyed) return <PagePlaceholder />;

  return (
    <LogContext.Provider value={context}>
      {/* One socket per page; the component ignores later `url` changes, hence the key on the section. The key here joins again after an expired sign-in, once the session has another token. */}
      <HocuspocusProviderWebsocketComponent key={refused?.token} url={collaborationUrl(page.id)}>
        <HocuspocusRoom
          name={page.id}
          document={copy.document}
          token={joinToken}
          onStateless={({ payload }) => {
            const notice = notices.receive(payload);
            if (notice?.type === CollaborationNotice.Pages) refreshPages();
            if (notice?.type === CollaborationNotice.Edited) void pageEdited(notice);
          }}
          onConnect={() => notices.connected()}
          onAuthenticationFailed={({ reason }) => {
            if (!RetryableRefusal.has(reason) && !props.deleted)
              setRefused({ reason, token: sentToken.current });
          }}
        >
          <LogPage {...props} notices={notices} feed={feed} copy={copy} openedAt={openedAt} />
        </HocuspocusRoom>
      </HocuspocusProviderWebsocketComponent>
    </LogContext.Provider>
  );
}
