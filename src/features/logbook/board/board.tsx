import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { clamp, isNil, isNotNil } from 'es-toolkit';
import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { match } from 'ts-pattern';

import { PageKind } from '@/api/logbook/types';
import { PaneSideResizeHandle, ShutPaneBar } from '@/features/circuit-viewer/pane-resize-handle';
import {
  DEFAULT_ORDER,
  logsOf,
  noFilterOf,
  researchLogQuery,
  researchLogsQuery,
  useCreateLog,
} from '@/features/logbook/api/research-logs';
import { EntityDetail } from '@/features/logbook/board/entity-detail';
import { Home } from '@/features/logbook/board/home';
import { useLayout } from '@/features/logbook/board/layout';
import { LogRail } from '@/features/logbook/board/log-rail';
import { PageOutline } from '@/features/logbook/board/page-outline';
import { UnsentCopies } from '@/features/logbook/board/unsent-copies';
import { PageEdits } from '@/features/logbook/collaboration/page-edits';
import {
  RAIL_FLOOR,
  RAIL_MAX,
  RAIL_SHUT_BELOW,
  SEARCH_WAIT_MS,
} from '@/features/logbook/constants';
import { PageSkeleton } from '@/features/logbook/elements/skeletons';
import { Latest } from '@/features/logbook/helpers';
import { EntityDetailContext, LogRailContext } from '@/features/logbook/log/context';
import { markSeed } from '@/features/logbook/log/ui-state';
import { navigate, pathOf } from '@/features/logbook/router';
import { Layout, RAIL_TAB_NAMES, RailTab, ViewMode } from '@/features/logbook/types';
import { useDebouncedValue } from '@/hooks/hooks';
import { cn } from '@/utils/css-class';

import type { IPage } from '@/api/logbook/types';
import type {
  IBoardProps,
  IEntityTarget,
  ILogOrder,
  ILogRail,
  IMore,
  IOpenPageHow,
  IScope,
  TRailTab,
  TViewMode,
} from '@/features/logbook/types';

const loadLogView = () => import('@/features/logbook/log/log-view');
const LogView = lazy(() => loadLogView().then((m) => ({ default: m.LogView })));

const RAIL = '@container/rail flex min-h-0 flex-none flex-col gap-3 overflow-hidden p-3';

export function Board({ me, project, logId, pageId }: IBoardProps) {
  const root = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const layout = useLayout(root);
  const narrow = layout === Layout.Narrow;

  const [scope, setScope] = useState<IScope>({ public: true, project: true });
  const [search, setSearch] = useState('');
  const [order, setOrder] = useState<ILogOrder>(DEFAULT_ORDER);
  const searched = useDebouncedValue(search, SEARCH_WAIT_MS);
  const filter = { ...scope, order, search: search.trim() === '' ? '' : searched };
  const off = noFilterOf(filter);
  const logs = useInfiniteQuery({
    ...researchLogsQuery(project, filter),
    placeholderData: keepPreviousData,
  });
  const listed = off ? [] : (logs.data?.logs ?? []);
  const total = off ? 0 : (logs.data?.total ?? 0);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = logs;
  const listLoading = logs.isFetching && !isFetchingNextPage;
  const more: IMore = {
    has: !off && hasNextPage && !listLoading,
    loading: isFetchingNextPage,
    failed: logs.isFetchNextPageError,
    onMore: () => {
      if (hasNextPage && !logs.isFetching) void fetchNextPage();
    },
  };
  const loading = !off && logs.isPending;
  const error = !off && logs.isError && isNil(logs.data) ? logs.error.message : null;
  useEffect(() => {
    if (logs.isSuccess) void loadLogView();
  }, [logs.isSuccess]);
  const create = useCreateLog(project);
  const inList = listed.find((log) => log.id === logId);
  const opened = useQuery({
    ...researchLogQuery(project, logId ?? ''),
    enabled: isNotNil(logId) && isNil(inList),
  });
  const active = inList ?? opened.data ?? null;

  const [railW, setRailW] = useState(RAIL_MAX);
  const [railShut, setRailShut] = useState(() => layout === Layout.Compact);
  const [detail, setDetail] = useState<(IEntityTarget & { readonly logId: string }) | null>(null);
  const [railHeldOpen, setRailHeldOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mode, setMode] = useState<TViewMode>(ViewMode.Read);
  const [railTab, setRailTab] = useState<TRailTab>(RailTab.Pages);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [pageOpener] = useState(() => new Latest<((page: IPage) => void) | null>(null));
  const [edits] = useState(() => new PageEdits());

  const [seenLayout, setSeenLayout] = useState(layout);
  if (seenLayout !== layout) {
    setSeenLayout(layout);
    setRailShut(layout === Layout.Compact);
    setDrawerOpen(false);
  }

  const pick = (id: string): void => {
    if (id !== logId) setMode(ViewMode.Read);
    setDrawerOpen(false);
    navigate(pathOf(project, id));
  };

  const openPage = (page: IPage, { edit = false, replace = false }: IOpenPageHow = {}): void => {
    if (edit) setMode(ViewMode.Edit);
    setDrawerOpen(false);
    // The log view shows it at once (and drops an artifact shown over it); the address follows.
    pageOpener.get()?.(page);
    navigate(
      pathOf(project, page.researchId, page.kind === PageKind.Main ? null : page.id),
      replace
    );
  };

  const startNew = (): void =>
    create.mutate(
      { name: 'Untitled log', description: 'A new research log.' },
      {
        onSuccess: (log) => {
          markSeed(log.id);
          setScope((s) => ({ ...s, project: true }));
          setMode(ViewMode.Edit);
          setDrawerOpen(false);
          navigate(pathOf(project, log.id));
        },
      }
    );

  const back = (): void => {
    setMode(ViewMode.Read);
    navigate(pathOf(project));
  };

  const shownDetail = isNotNil(detail) && detail.logId === logId ? detail : null;
  const railFolded = railShut || (isNotNil(shownDetail) && layout === Layout.Wide && !railHeldOpen);
  const openRail = (): void => {
    setRailShut(false);
    if (isNotNil(shownDetail)) setRailHeldOpen(true);
    setRailW((w) => Math.max(w, RAIL_FLOOR));
  };

  // Read when the grab bar moves: the drag handler is the one from when the drag began.
  const folded = useRef(railFolded);
  useLayoutEffect(() => {
    folded.current = railFolded;
  });

  // The scan config's grab bar: it stays beside the shut bar, so dragging it out opens the rail again.
  const dragRail = (left: number): void => {
    const wanted = left - 8;
    if (wanted < RAIL_SHUT_BELOW) {
      // Already folded (an entity detail folds it): a short drag must not also shut it for good.
      if (!folded.current) setRailShut(true);
      return;
    }
    openRail();
    setRailW(clamp(Math.round(wanted), RAIL_FLOOR, RAIL_MAX));
  };

  const railShown = narrow ? drawerOpen : !railFolded;
  const logRail: ILogRail = {
    tab: railTab,
    slot,
    shown: railShown,
    historyShown: railShown && railTab === RailTab.History,
    show: (tab) => {
      setRailTab(tab);
      if (narrow) setDrawerOpen(true);
      else openRail();
    },
    close: () => setDrawerOpen(false),
    pageOpener,
    edits,
  };

  const rail = isNil(logId) ? null : (
    <LogRail
      log={active}
      tab={railTab}
      drawer={narrow}
      onTab={setRailTab}
      onSlot={setSlot}
      onBack={back}
      onClose={() => setDrawerOpen(false)}
    >
      <PageOutline
        project={project}
        logId={logId}
        logName={active?.name ?? 'Research log'}
        pageId={pageId}
        edits={edits}
        onOpen={openPage}
      />
    </LogRail>
  );
  const openDetail = (target: IEntityTarget): void => {
    if (isNotNil(logId)) setDetail({ ...target, logId });
  };
  const closeDetail = (): void => {
    setDetail(null);
    setRailHeldOpen(false);
  };

  return (
    <EntityDetailContext.Provider value={openDetail}>
      <LogRailContext.Provider value={logRail}>
        <div
          ref={root}
          className="relative flex h-full flex-col overflow-x-clip bg-background py-px pr-1 pl-3 text-primary-9 data-[layout=narrow]:px-2"
          data-layout={layout}
        >
          <UnsentCopies userId={me.userId} enabled={logs.isSuccess} />
          <div ref={grid} className="flex min-h-0 flex-1 gap-4">
            {isNil(logId) ? (
              <main className="flex min-h-0 min-w-0 flex-1">
                <Home
                  logs={listed}
                  total={total}
                  more={more}
                  loading={loading}
                  error={error}
                  project={project}
                  scope={scope}
                  search={search}
                  order={order}
                  onOrder={setOrder}
                  creating={create.isPending}
                  onScope={setScope}
                  onSearch={setSearch}
                  onPick={pick}
                  onNew={startNew}
                />
              </main>
            ) : (
              <>
                {match({ narrow, railFolded })
                  .with({ narrow: true }, () => (
                    <>
                      {drawerOpen ? (
                        <button
                          type="button"
                          className="fixed inset-0 z-55 cursor-default border-0 bg-[rgba(0,16,38,0.32)]"
                          aria-label="Close the log panel"
                          onClick={() => setDrawerOpen(false)}
                        />
                      ) : null}
                      <aside
                        className={cn(RAIL, 'drawer fixed z-60 w-[min(360px,calc(100vw-40px))]')}
                        data-open={drawerOpen}
                        aria-label="Log panel"
                      >
                        {rail}
                      </aside>
                    </>
                  ))
                  .with({ railFolded: true }, () => (
                    <ShutPaneBar upright title={RAIL_TAB_NAMES[railTab]} onOpen={openRail} />
                  ))
                  .otherwise(() => (
                    <aside
                      className={cn('logbook-card', RAIL)}
                      style={{ width: railW }}
                      aria-label="Log panel"
                    >
                      {rail}
                    </aside>
                  ))}
                <main className="relative flex min-h-0 min-w-0 flex-1">
                  {narrow ? null : (
                    <div className="absolute inset-y-0 -left-2 z-5">
                      <PaneSideResizeHandle containerRef={grid} minWidth={0} onResize={dragRail} />
                    </div>
                  )}
                  <Suspense fallback={<PageSkeleton />}>
                    <LogView
                      key={logId}
                      me={me}
                      project={project}
                      logId={logId}
                      pageId={pageId}
                      log={active}
                      layout={layout}
                      mode={mode}
                      onMode={setMode}
                      onBack={back}
                      onOpenList={() => setDrawerOpen(true)}
                    />
                  </Suspense>
                </main>
                {isNil(shownDetail) ? null : (
                  <EntityDetail
                    target={shownDetail}
                    project={project}
                    narrow={narrow}
                    onClose={closeDetail}
                  />
                )}
              </>
            )}
          </div>
        </div>
      </LogRailContext.Provider>
    </EntityDetailContext.Provider>
  );
}
