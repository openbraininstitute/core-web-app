import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render as renderBare, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { PageKind, ProblemType } from '@/api/logbook/types';
import { PageEdits } from '@/features/logbook/collaboration/page-edits';
import { NEAR_MARGIN, READING_LINE, WARM_KEEP_MS } from '@/features/logbook/constants';
import { LogRailContext } from '@/features/logbook/log/context';
import { LogView } from '@/features/logbook/log/log-view';
import { pathOf } from '@/features/logbook/router';
import { Layout, PageEdge, RailTab, TabKind, ViewMode } from '@/features/logbook/types';
import { keyBuilderLogbook } from '@/ui/use-query-keys/logbook';

import { FakeIntersectionObserver, observerOf, sectionOf } from './fake-observers';

import type { Editor } from '@tiptap/react';
import type { ReactElement, ReactNode } from 'react';
import type { IPage } from '@/api/logbook/types';
import type { ILogPageProps, ILogRail, ILogViewProps } from '@/features/logbook/types';

const LAB = '0096a3d9-7e41-4f7a-afda-332d0504133a';
const PROJECT = '3dcb6f91-1381-4c8f-814a-554c634ed4e8';
const LOG = '57577a8b-3a80-4f16-95a8-92b0ffb3214c';

const state = vi.hoisted(() => ({
  pages: [] as unknown[],
  pending: false,
  fetchedAt: 1,
  unready: new Set<string>(),
  sockets: new Set<string>(),
  views: new Map<string, unknown>(),
  stateless: new Map<string, (data: { payload: string }) => void>(),
  token: 'token',
  joins: [] as string[],
  refuse: (_data: { reason: string }): void => undefined,
  navigate: vi.fn(),
  refreshPages: vi.fn(),
}));

vi.mock('@/features/logbook/api/pages', () => ({
  usePages: () => ({
    data: state.pending ? undefined : state.pages,
    isPending: state.pending,
    isError: false,
    error: null,
    dataUpdatedAt: state.fetchedAt,
    errorUpdatedAt: 0,
  }),
  useRefreshPages: () => state.refreshPages,
}));
vi.mock('@/features/logbook/api/log-files', () => ({ useArtifacts: () => ({ data: [] }) }));
vi.mock('@/hooks/session', () => ({
  getClientSession: async () => ({ accessToken: state.token }),
}));
vi.mock('next-auth/react', () => ({
  useSession: () => ({ data: { accessToken: state.token } }),
}));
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
      token: () => Promise<string>;
      onStateless: (data: { payload: string }) => void;
      onAuthenticationFailed: (data: { reason: string }) => void;
      children: unknown;
    }) => {
      const { token } = props;
      state.stateless.set(props.name, props.onStateless);
      state.refuse = props.onAuthenticationFailed;
      useEffect(() => {
        void token().then((sent) => state.joins.push(sent));
      }, [token]);
      return props.children;
    },
  };
});
vi.mock('@/features/logbook/log/log-page', async () => {
  const { useEffect } = await import('react');
  return {
    LogPage: (props: ILogPageProps) => {
      state.views.set(props.page.id, props);
      const { page, onEditor } = props;
      useEffect(() => {
        if (state.unready.has(page.id)) return;
        onEditor(page.id, { commands: { focus: () => true }, state: {} } as unknown as Editor);
        return () => onEditor(page.id, null);
      }, [page.id, onEditor]);
      return (
        <div
          data-testid={`view-${props.page.id}`}
          data-active={props.active}
          data-keep={String(props.keepMs)}
          data-artifacts={props.artifacts.join(' ')}
          data-file={props.artifactId ?? ''}
        />
      );
    },
  };
});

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

const onMode = vi.fn();
const props = (pageId: string | null): ILogViewProps => ({
  me: { userId: 'me', name: 'Me' } as ILogViewProps['me'],
  project: { virtualLabId: LAB, projectId: PROJECT },
  logId: LOG,
  pageId,
  log: null,
  layout: Layout.Wide,
  mode: ViewMode.Edit,
  onMode,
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
const railOf = (): ILogRail => ({
  tab: RailTab.Files,
  slot: null,
  shown: true,
  historyShown: false,
  show: () => undefined,
  close: () => undefined,
  edits: new PageEdits(),
});
const view = (id: string): HTMLElement => screen.getByTestId(`view-${id}`);
const data = (id: string, name: string): string | null => view(id).getAttribute(`data-${name}`);
const propsOf = (id: string): ILogPageProps => state.views.get(id) as ILogPageProps;
const orderOnScreen = (): (string | null)[] =>
  [...document.querySelectorAll('[data-page-id]')].map((item) => item.getAttribute('data-page-id'));
const near = (...changes: [string, boolean][]) =>
  act(() => observerOf(NEAR_MARGIN).fire(changes.map(([id, on]) => [sectionOf(id), on])));
const onLine = (...changes: [string, boolean][]) =>
  act(() => observerOf(READING_LINE).fire(changes.map(([id, on]) => [sectionOf(id), on])));
const userScroll = () =>
  act(() => {
    screen.getByTestId('logbook-pages').dispatchEvent(new Event('wheel'));
  });
const scrolled = vi.fn();

beforeEach(() => {
  state.pages = [main, a, b, c];
  state.pending = false;
  state.fetchedAt = 1;
  state.token = 'token';
  state.joins = [];
  state.unready.clear();
  state.sockets.clear();
  state.views.clear();
  state.stateless.clear();
  state.navigate.mockClear();
  state.refreshPages.mockClear();
  onMode.mockClear();
  scrolled.mockClear();
  FakeIntersectionObserver.all = [];
  vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);
  Element.prototype.scrollIntoView = function scrollIntoView(this: Element) {
    scrolled(this.getAttribute('data-page-id'));
  };
});

afterEach(() => {
  vi.unstubAllGlobals();
});

test('the pages sit one after another, main first; only pages near the screen open a socket', async () => {
  state.pages = [a, main, b, c];
  render(<LogView {...props(null)} />);
  expect(orderOnScreen()).toEqual(['main', 'a', 'b', 'c']);
  expect(screen.queryByTestId('view-main')).toBeNull();

  near(['main', true], ['a', true]);
  await screen.findByTestId('view-a');
  expect(screen.queryByTestId('view-b')).toBeNull();
  await waitFor(() => expect([...state.sockets].toSorted()).toEqual(['a', 'main']));
});

test('pages still open when the page list arrives after the first render', async () => {
  state.pending = true;
  const { rerender } = render(<LogView {...props(null)} />);
  expect(screen.queryByTestId('logbook-pages')).toBeNull();
  state.pending = false;
  rerender(<LogView {...props(null)} />);
  near(['main', true]);
  await screen.findByTestId('view-main');
});

test('a page scrolled away stays warm, and is freed once cooled; the page read is never cooled', async () => {
  render(<LogView {...props(null)} />);
  near(['main', true], ['a', true]);
  await screen.findByTestId('view-a');
  userScroll();
  onLine(['a', true]);
  near(['main', false]);
  expect(data('main', 'keep')).toBe(String(WARM_KEEP_MS));
  expect(data('a', 'keep')).toBe('null');

  act(() => propsOf('a').onCool('main'));
  expect(screen.queryByTestId('view-main')).toBeNull();
  await waitFor(() => expect([...state.sockets]).toEqual(['a']));

  near(['a', false]);
  expect(data('a', 'keep')).toBe('null');
});

test('the toolbar follows the page with the caret while it is near, else the page read', async () => {
  render(<LogView {...props(null)} />);
  near(['main', true], ['a', true]);
  await screen.findByTestId('view-a');
  userScroll();
  onLine(['a', true]);
  expect(data('a', 'active')).toBe('true');
  expect(data('main', 'active')).toBe('false');

  act(() => propsOf('main').onFocusPage('main'));
  expect(data('main', 'active')).toBe('true');
  near(['main', false]);
  expect(data('a', 'active')).toBe('true');
});

test('a pages notice on any open page socket reads the page list again; other notices do not', async () => {
  render(<LogView {...props(null)} />);
  near(['main', true], ['a', true]);
  await screen.findByTestId('view-a');
  const notify = (pageId: string, notice: object) =>
    act(() => state.stateless.get(pageId)?.({ payload: JSON.stringify(notice) }));
  notify('main', { type: 'pages' });
  notify('a', { type: 'pages' });
  notify('a', { type: 'saved', own: false });
  expect(state.refreshPages).toHaveBeenCalledTimes(2);
});

test('the address follows the page read (replaced) once a person scrolls; a new address jumps there', async () => {
  const shown = render(<LogView {...props('b')} />);
  await waitFor(() => expect(scrolled).toHaveBeenLastCalledWith('b'));
  onLine(['a', true]);
  expect(state.navigate).not.toHaveBeenCalled();

  userScroll();
  const project = { virtualLabId: LAB, projectId: PROJECT };
  await waitFor(() =>
    expect(state.navigate).toHaveBeenLastCalledWith(pathOf(project, LOG, 'a'), true)
  );

  shown.rerender(<LogView {...props('a')} />);
  expect(scrolled).toHaveBeenCalledTimes(1);
  shown.rerender(<LogView {...props('c')} />);
  await waitFor(() => expect(scrolled).toHaveBeenLastCalledWith('c'));
});

test('the address names the page with the caret while it is near, so a reload opens it', async () => {
  render(<LogView {...props(null)} />);
  near(['main', true], ['a', true]);
  await screen.findByTestId('view-a');
  userScroll();
  onLine(['a', true]);
  const project = { virtualLabId: LAB, projectId: PROJECT };
  await waitFor(() =>
    expect(state.navigate).toHaveBeenLastCalledWith(pathOf(project, LOG, 'a'), true)
  );
  act(() => propsOf('main').onFocusPage('main'));
  await waitFor(() =>
    expect(state.navigate).toHaveBeenLastCalledWith(pathOf(project, LOG, null), true)
  );
});

test('a link to a page the list does not have yet reads the list once, then opens the page', async () => {
  state.pages = [main, a, b];
  const shown = render(<LogView {...props('c')} />);
  await waitFor(() => expect(state.refreshPages).toHaveBeenCalledTimes(1));
  expect(scrolled).not.toHaveBeenCalled();
  shown.rerender(<LogView {...props('c')} />);
  expect(state.refreshPages).toHaveBeenCalledTimes(1);

  state.pages = [main, a, b, c];
  state.fetchedAt = 2;
  shown.rerender(<LogView {...props('c')} />);
  await waitFor(() => expect(scrolled).toHaveBeenLastCalledWith('c'));
  expect(state.navigate).not.toHaveBeenCalled();
});

test('a link to a page that is gone shows main once a fresh list still lacks it', async () => {
  const shown = render(<LogView {...props('gone')} />);
  await waitFor(() => expect(state.refreshPages).toHaveBeenCalledTimes(1));
  state.fetchedAt = 2;
  shown.rerender(<LogView {...props('gone')} />);
  await waitFor(() => expect(scrolled).toHaveBeenLastCalledWith('main'));
  const project = { virtualLabId: LAB, projectId: PROJECT };
  await waitFor(() =>
    expect(state.navigate).toHaveBeenLastCalledWith(pathOf(project, LOG, null), true)
  );
});

test('the toolbar stays on the last page until the page jumped to has its editor', async () => {
  state.unready.add('c');
  render(<LogView {...props(null)} />);
  near(['main', true]);
  await screen.findByTestId('view-main');
  act(() => propsOf('main').onOpenPage(c));
  near(['c', true]);
  await screen.findByTestId('view-c');
  expect(data('main', 'active')).toBe('true');
  expect(data('c', 'active')).toBe('false');

  act(() => propsOf('c').onEditor('c', { commands: { focus: () => true } } as unknown as Editor));
  expect(data('c', 'active')).toBe('true');
});

test('a page opened from inside a page (an edit notice) is written to the address', async () => {
  render(<LogView {...props(null)} />);
  near(['main', true], ['a', true]);
  await screen.findByTestId('view-a');
  act(() => propsOf('main').onFocusPage('main'));
  act(() => propsOf('main').onOpenPage(c));
  expect(scrolled).toHaveBeenLastCalledWith('c');
  const project = { virtualLabId: LAB, projectId: PROJECT };
  await waitFor(() =>
    expect(state.navigate).toHaveBeenLastCalledWith(pathOf(project, LOG, 'c'), true)
  );
});

test('a file opens as a tab over the pages; the log tab shows the pages again', async () => {
  render(<LogView {...props(null)} />);
  near(['main', true]);
  await screen.findByTestId('view-main');
  act(() => propsOf('main').onOpenArtifact('fig.png'));
  expect(onMode).toHaveBeenLastCalledWith(ViewMode.Edit);
  expect(data('main', 'file')).toBe('fig.png');
  expect(data('main', 'artifacts')).toBe('fig.png');

  act(() => propsOf('main').onSelectTab({ kind: TabKind.Page, id: 'main' }));
  expect(data('main', 'file')).toBe('');
  act(() => propsOf('main').onCloseTab({ kind: TabKind.Artifact, id: 'fig.png' }));
  expect(data('main', 'artifacts')).toBe('');
});

test('a preview keeps the rail drawer open; opening for real reveals the editor', async () => {
  const close = vi.fn();
  render(
    <LogRailContext.Provider value={{ ...railOf(), close }}>
      <LogView {...props(null)} />
    </LogRailContext.Provider>
  );
  near(['main', true]);
  await screen.findByTestId('view-main');

  act(() => propsOf('main').onOpenArtifact('fig.png', { preview: true }));
  act(() => propsOf('main').onOpenPage(main, { preview: true }));
  expect(close).not.toHaveBeenCalled();
  expect(data('main', 'file')).toBe('');

  act(() => propsOf('main').onOpenArtifact('fig.png'));
  act(() => propsOf('main').onOpenPage(main));
  expect(close).toHaveBeenCalledTimes(2);
});

test('a page deleted while near keeps its place, marked deleted, until it is scrolled away', async () => {
  const shown = render(<LogView {...props(null)} />);
  near(['main', true], ['a', true]);
  await screen.findByTestId('view-a');
  onLine(['main', true]);

  state.pages = [main, b, c];
  shown.rerender(<LogView {...props(null)} />);
  expect(propsOf('a').deleted).toBe(true);
  expect(orderOnScreen()).toEqual(['main', 'a', 'b', 'c']);

  near(['a', false]);
  expect(data('a', 'keep')).toBe('0');
});

test('an arrow at the edge of a page moves the caret into the page beside it', async () => {
  render(<LogView {...props(null)} />);
  near(['main', true], ['a', true]);
  await screen.findByTestId('view-a');
  const focus = vi.fn();
  act(() => propsOf('a').onEditor('a', { commands: { focus }, state: {} } as unknown as Editor));

  expect(propsOf('main').onEdge('main', PageEdge.After)).toBe(true);
  expect(focus).toHaveBeenLastCalledWith('start');
  expect(propsOf('main').onEdge('main', PageEdge.Before)).toBe(false);

  expect(propsOf('a').onEdge('a', PageEdge.After)).toBe(true);
  expect(scrolled).toHaveBeenLastCalledWith('b');
});

test('a page opened by an arrow does not take the caret once it went somewhere else', async () => {
  render(<LogView {...props(null)} />);
  near(['main', true], ['a', true]);
  await screen.findByTestId('view-a');
  expect(propsOf('a').onEdge('a', PageEdge.After)).toBe(true);
  act(() => propsOf('main').onFocusPage('main'));
  const focus = vi.fn();
  act(() => propsOf('a').onEditor('b', { commands: { focus } } as unknown as Editor));
  expect(focus).not.toHaveBeenCalled();
});

test('an edit of another page stays unseen until that page is the active one', async () => {
  state.pages = [main, a, b];
  queries.setQueryData(keyBuilderLogbook.contributors(PROJECT, LOG), [
    { actorId: 2, userId: 'me', label: 'me-claude', via: 'agent', lastAt: '2026-11-20T12:00:00Z' },
  ]);
  const rail = railOf();
  render(
    <LogRailContext.Provider value={rail}>
      <LogView {...props(null)} />
    </LogRailContext.Provider>
  );
  near(['main', true], ['b', true]);
  await screen.findByTestId('view-b');
  onLine(['main', true]);
  act(() =>
    state.stateless.get('main')?.({
      payload: JSON.stringify({
        type: 'edited',
        pageId: 'b',
        actorIds: [2],
        at: '2026-12-02T10:00:00.000Z',
      }),
    })
  );
  await waitFor(() => expect(rail.edits.snapshot().unseen['b']?.actors[0]?.name).toBe('me-claude'));

  act(() => propsOf('b').onFocusPage('b'));
  await waitFor(() => expect(rail.edits.snapshot().unseen['b']).toBeUndefined());
});

test('a page refused with an old token joins again once the session has a new one', async () => {
  const { rerender } = render(<LogView {...props(null)} />);
  near(['main', true]);
  await waitFor(() => expect(state.joins).toEqual(['token']));
  act(() => state.refuse({ reason: ProblemType.Unauthenticated }));
  expect(screen.getByRole('alert').textContent).toContain('cannot be opened');
  state.token = 'fresh';
  rerender(<LogView {...props(null)} />);
  await screen.findByTestId('view-main');
  await waitFor(() => expect(state.joins).toEqual(['token', 'fresh']));
});

test('a refusal of the old token that comes after the new one joins again at once', async () => {
  const { rerender } = render(<LogView {...props(null)} />);
  near(['main', true]);
  await waitFor(() => expect(state.joins).toEqual(['token']));
  state.token = 'fresh';
  rerender(<LogView {...props(null)} />);
  act(() => state.refuse({ reason: ProblemType.Unauthenticated }));
  await waitFor(() => expect(state.joins).toEqual(['token', 'fresh']));
  expect(screen.queryByRole('alert')).toBeNull();
  act(() => state.refuse({ reason: ProblemType.Unauthenticated }));
  expect(screen.getByRole('alert').textContent).toContain('cannot be opened');
});

test.each([
  ProblemType.Forbidden,
  ProblemType.NotFound,
])('a page refused as %s stays closed when the session gets a new token', async (reason) => {
  const { rerender } = render(<LogView {...props(null)} />);
  near(['main', true]);
  await waitFor(() => expect(state.joins).toEqual(['token']));
  act(() => state.refuse({ reason }));
  state.token = 'fresh';
  rerender(<LogView {...props(null)} />);
  expect(screen.getByRole('alert').textContent).toContain('cannot be opened');
  expect(state.joins).toEqual(['token']);
});
