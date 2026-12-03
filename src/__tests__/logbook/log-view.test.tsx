import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render as renderBare, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';

import { PageKind } from '@/api/logbook/types';
import { PageEdits } from '@/features/logbook/collaboration/page-edits';
import { WARM_KEEP_MS } from '@/features/logbook/constants';
import { Latest } from '@/features/logbook/helpers';
import { LogRailContext } from '@/features/logbook/log/context';
import { LogView } from '@/features/logbook/log/log-view';
import { tabKey } from '@/features/logbook/log/open-tabs';
import { Layout, RailTab, TabKind, ViewMode } from '@/features/logbook/types';
import { keyBuilderLogbook } from '@/ui/use-query-keys/logbook';

import type { ReactElement, ReactNode } from 'react';
import type { IPage } from '@/api/logbook/types';
import type { ILogPageProps, ILogRail, ILogViewProps } from '@/features/logbook/types';

const LAB = '0096a3d9-7e41-4f7a-afda-332d0504133a';
const PROJECT = '3dcb6f91-1381-4c8f-814a-554c634ed4e8';
const LOG = '57577a8b-3a80-4f16-95a8-92b0ffb3214c';

const state = vi.hoisted(() => ({
  pages: [] as unknown[],
  sockets: new Set<string>(),
  views: new Map<string, unknown>(),
  stateless: new Map<string, (data: { payload: string }) => void>(),
  navigate: vi.fn(),
  refreshPages: vi.fn(),
}));

vi.mock('@/features/logbook/api/pages', () => ({
  usePages: () => ({ data: state.pages, isPending: false, isError: false, error: null }),
  useRefreshPages: () => state.refreshPages,
}));
vi.mock('@/hooks/session', () => ({ getClientSession: async () => ({ accessToken: 'token' }) }));
vi.mock('@/api/logbook/utils', () => ({ collaborationUrl: (pageId: string) => pageId }));
vi.mock('@/features/logbook/router', async (original) => ({
  ...(await original<typeof import('@/features/logbook/router')>()),
  navigate: state.navigate,
}));
vi.mock('@/features/logbook/collaboration/local-copy', () => ({
  acquireCopy: () => Promise.resolve({ document: { isDestroyed: false } }),
  releaseCopy: () => undefined,
}));
vi.mock('@hocuspocus/provider-react', async () => {
  const { useEffect } = await import('react');
  return {
    HocuspocusProviderWebsocketComponent: (props: { url: string; children: unknown }) => {
      useEffect(() => {
        state.sockets.add(props.url);
        return () => void state.sockets.delete(props.url);
      }, [props.url]);
      return props.children;
    },
    HocuspocusRoom: (props: {
      name: string;
      onStateless: (data: { payload: string }) => void;
      children: unknown;
    }) => {
      state.stateless.set(props.name, props.onStateless);
      return props.children;
    },
  };
});
vi.mock('@/features/logbook/log/log-page', () => ({
  LogPage: (props: ILogPageProps) => {
    state.views.set(props.page.id, props);
    return (
      <div
        data-testid={`view-${props.page.id}`}
        data-shown={props.shown}
        data-keep={String(props.keepMs)}
        data-tabs={props.tabs.map(tabKey).join(' ')}
        data-file={props.artifactId ?? ''}
      />
    );
  },
}));

const page = (id: string, kind: IPage['kind'] = PageKind.Section): IPage => ({
  id,
  researchId: LOG,
  kind,
  title: id,
  position: 0,
  version: 1,
  editedAt: '2026-11-20T12:00:00Z',
  editedBy: null,
});
const main = page('main', PageKind.Main);
const a = page('a');
const b = page('b');
const c = page('c');

const props = (pageId: string | null): ILogViewProps => ({
  me: { userId: 'me', name: 'Me' } as ILogViewProps['me'],
  project: { virtualLabId: LAB, projectId: PROJECT },
  logId: LOG,
  pageId,
  log: null,
  layout: Layout.Wide,
  mode: ViewMode.Edit,
  onMode: () => undefined,
  onBack: () => undefined,
  onOpenList: () => undefined,
});
const queries = new QueryClient();
const render = (ui: ReactElement) =>
  renderBare(ui, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queries}>{children}</QueryClientProvider>
    ),
  });
const railOf = (pageOpener = new Latest<((target: IPage) => void) | null>(null)): ILogRail => ({
  tab: RailTab.Pages,
  slot: null,
  shown: true,
  historyShown: false,
  show: () => undefined,
  close: () => undefined,
  pageOpener,
  edits: new PageEdits(),
});
const view = (id: string): HTMLElement => screen.getByTestId(`view-${id}`);
const onScreen = (id: string): boolean => view(id).parentElement?.className === 'contents';
const offScreen = (id: string): boolean => view(id).parentElement?.className === 'hidden';
const data = (id: string, name: string): string | null => view(id).getAttribute(`data-${name}`);
const propsOf = (id: string): ILogPageProps => state.views.get(id) as ILogPageProps;
const base = `/app/virtual-lab/${LAB}/${PROJECT}/logbook/${LOG}`;

beforeEach(() => {
  state.pages = [main, a, b, c];
  state.sockets.clear();
  state.views.clear();
  state.stateless.clear();
  state.navigate.mockClear();
  state.refreshPages.mockClear();
});

test('a pages notice on any open page socket reads the page list again; other notices do not', async () => {
  const shown = render(<LogView {...props('a')} />);
  await screen.findByTestId('view-a');
  shown.rerender(<LogView {...props('b')} />);
  await screen.findByTestId('view-b');

  const notify = (pageId: string, notice: object) =>
    act(() => state.stateless.get(pageId)?.({ payload: JSON.stringify(notice) }));
  notify('a', { type: 'pages' }); // a warm page
  notify('b', { type: 'pages' }); // the page on screen
  notify('b', { type: 'saved', own: false });
  expect(state.refreshPages).toHaveBeenCalledTimes(2);
});

test('the page left stays mounted with its socket, hidden; the one shown is on screen', async () => {
  const shown = render(<LogView {...props(null)} />);
  await screen.findByTestId('view-main');
  expect(onScreen('main')).toBe(true);
  expect(data('main', 'keep')).toBe('null');

  shown.rerender(<LogView {...props('a')} />);
  await screen.findByTestId('view-a');
  expect(onScreen('a')).toBe(true);
  expect(offScreen('main')).toBe(true);
  expect(data('main', 'keep')).toBe(String(WARM_KEEP_MS));
  expect(data('a', 'tabs')).toBe('page:a');
  await waitFor(() => expect([...state.sockets].toSorted()).toEqual(['a', 'main']));
});

test('a tab click shows its page at once and moves the address; cooling frees the page left', async () => {
  const shown = render(<LogView {...props('a')} />);
  await screen.findByTestId('view-a');
  act(() => propsOf('a').onSelectTab({ kind: TabKind.Page, id: 'main' }));
  await screen.findByTestId('view-main');
  expect(onScreen('main')).toBe(true);
  expect(offScreen('a')).toBe(true);
  expect(state.navigate).toHaveBeenLastCalledWith(base);

  shown.rerender(<LogView {...props(null)} />);
  expect(onScreen('main')).toBe(true);
  expect(data('a', 'keep')).toBe(String(WARM_KEEP_MS));

  act(() => propsOf('a').onCool('a'));
  expect(screen.queryByTestId('view-a')).toBeNull();
  await waitFor(() => expect([...state.sockets]).toEqual(['main']));
  expect(data('main', 'tabs')).toBe('page:a');
});

test('the page on screen cannot be cooled; a closed tab and a page past the warm limit go at once', async () => {
  const shown = render(<LogView {...props('a')} />);
  await screen.findByTestId('view-a');
  act(() => propsOf('a').onCool('a'));
  expect(onScreen('a')).toBe(true);

  for (const next of ['b', 'c', null]) {
    shown.rerender(<LogView {...props(next)} />);
    await screen.findByTestId(`view-${next ?? 'main'}`);
  }
  expect(data('c', 'keep')).toBe(String(WARM_KEEP_MS));
  expect(data('b', 'keep')).toBe(String(WARM_KEEP_MS));
  expect(data('a', 'keep')).toBe('0');

  act(() => propsOf('main').onCloseTab({ kind: TabKind.Page, id: 'c' }));
  expect(data('c', 'keep')).toBe('0');
  expect(data('main', 'tabs')).toBe('page:a page:b');
  expect(state.navigate).not.toHaveBeenCalled();
});

test('a file opens over the page on screen and stays when its page tab closes', async () => {
  render(<LogView {...props('a')} />);
  await screen.findByTestId('view-a');
  act(() => propsOf('a').onOpenArtifact('fig.png'));
  expect(data('a', 'file')).toBe('fig.png');
  expect(data('a', 'tabs')).toBe('page:a artifact:fig.png');
  expect(state.navigate).not.toHaveBeenCalled();

  act(() => propsOf('a').onCloseTab({ kind: TabKind.Page, id: 'a' }));
  await screen.findByTestId('view-main');
  expect(onScreen('main')).toBe(true);
  expect(data('main', 'file')).toBe('fig.png');
  expect(state.navigate).toHaveBeenLastCalledWith(base);
});

test('a page deleted while warm loses its view and tab; deleted on screen, it stays read-only', async () => {
  const shown = render(<LogView {...props('a')} />);
  await screen.findByTestId('view-a');
  shown.rerender(<LogView {...props('b')} />);
  await screen.findByTestId('view-b');

  state.pages = [main, c];
  shown.rerender(<LogView {...props('b')} />);
  expect(screen.queryByTestId('view-a')).toBeNull();
  expect(onScreen('b')).toBe(true);
  expect(propsOf('b').deleted).toBe(true);
  expect(data('b', 'tabs')).toBe('page:b');
});

test('a page row clicked while an artifact covers that same page shows the page again', async () => {
  const pageOpener = new Latest<((target: IPage) => void) | null>(null);
  const rail = railOf(pageOpener);
  const shown = render(
    <LogRailContext.Provider value={rail}>
      <LogView {...props(null)} />
    </LogRailContext.Provider>
  );
  await screen.findByTestId('view-main');
  act(() => propsOf('main').onOpenArtifact('file-1'));
  await waitFor(() => expect(data('main', 'file')).toBe('file-1'));

  // The address does not change (same page), so only the view's own opener can clear the artifact.
  act(() => pageOpener.get()?.(main));
  await waitFor(() => expect(data('main', 'file')).toBe(''));

  shown.unmount();
  expect(pageOpener.get()).toBeNull();
});

test('an edit of another page is kept as unseen with its writers named, until that page is shown', async () => {
  state.pages = [main, a, b];
  queries.setQueryData(keyBuilderLogbook.contributors(PROJECT, LOG), [
    { actorId: 1, userId: 'me', label: 'Me', via: 'ui', lastAt: '2026-11-20T12:00:00Z' },
    { actorId: 2, userId: 'me', label: 'me-claude', via: 'agent', lastAt: '2026-11-20T12:00:00Z' },
  ]);
  const rail = railOf();
  const edited = (pageId: string, actorIds: number[], at: string) =>
    act(() =>
      state.stateless.get('a')?.({
        payload: JSON.stringify({ type: 'edited', pageId, actorIds, at }),
      })
    );
  const shown = render(
    <LogRailContext.Provider value={rail}>
      <LogView {...props('a')} />
    </LogRailContext.Provider>
  );
  await screen.findByTestId('view-a');

  edited('b', [1], '2026-12-02T10:00:00.000Z');
  edited('b', [1, 2], '2026-12-02T10:00:05.000Z');
  await waitFor(() => expect(rail.edits.snapshot().unseen['b']?.actors[0]?.name).toBe('me-claude'));
  expect(rail.edits.snapshot().unseen['b']?.actors).toHaveLength(1);
  expect(rail.edits.snapshot().toast?.pageId).toBe('b');
  expect(state.refreshPages).not.toHaveBeenCalled();

  shown.rerender(
    <LogRailContext.Provider value={rail}>
      <LogView {...props('b')} />
    </LogRailContext.Provider>
  );
  await waitFor(() => expect(rail.edits.snapshot()).toEqual({ unseen: {}, toast: null }));
});
