import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ReactNode } from 'react';
import type { TNotebookEntityType } from '@/services/notebooks';

const services = vi.hoisted(() => ({
  listNotebookSessions: vi.fn(),
  startNotebookSession: vi.fn(),
  openNotebookSession: vi.fn(),
  stopNotebookSession: vi.fn(),
  getNotebookProfiles: vi.fn(),
  getNotebookSessionActivity: vi.fn(),
}));
const notification = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }));
const virtualLab = vi.hoisted(() => ({ getVirtualLab: vi.fn() }));

vi.mock('@/services/notebooks', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  ...services,
}));
vi.mock('@/ui/hooks/use-workspace', () => ({
  useWorkspace: () => ({ virtualLabId: 'vlab', projectId: 'proj' }),
}));
vi.mock('@/components/notification', () => ({ useAppNotification: () => notification }));
vi.mock('@/features/low-credits', () => ({
  useLowCredits: () => ({ reportError: () => false, creditsModal: null }),
}));
vi.mock('@/api/virtual-lab-svc/queries/virtual-lab', () => virtualLab);
vi.mock('@/config', () => ({ config: { DEPLOYMENT_ENV: 'production' } }));

import { EntityTypeDict } from '@/api/entitycore/types/entity-type';
import { useJupyterHubSessions, useRunNotebook } from '@/features/notebooks/hooks/use-run-notebook';

const session = (overrides: Record<string, unknown> = {}) => ({
  session_number: 0,
  kind: 'notebook',
  state: 'running',
  profile: 'small',
  started_on: null,
  url: 'https://hub/user/x/0',
  ...overrides,
});

const deferred = <T,>() => {
  let resolve: (value: T) => void = () => {};
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
};

function wrapperFor(client: QueryClient) {
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

const newClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });

function setup(sessions: unknown[] = [], client = newClient()) {
  services.listNotebookSessions.mockResolvedValue({ sessions, max_sessions: 3 });
  const hook = renderHook(() => useJupyterHubSessions({ cloud: 'cell_a' }), {
    wrapper: wrapperFor(client),
  });
  return { hook, client };
}

/** The hook plus the sessions query the open panel would run. */
function setupWithOpenPanel(sessions: unknown[] = []) {
  services.listNotebookSessions.mockResolvedValue({ sessions, max_sessions: 3 });
  const hook = renderHook(
    () => {
      const hub = useJupyterHubSessions({ cloud: 'cell_a' });
      const list = useQuery(hub.panel.sessionsQuery);
      return { hub, list };
    },
    { wrapper: wrapperFor(newClient()) }
  );
  return hook;
}

const SCOPE = { vlabId: 'vlab', projectId: 'proj', cloud: 'cell_a' };

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(window, 'open').mockImplementation(() => ({ opener: window }) as unknown as Window);
  services.startNotebookSession.mockResolvedValue({
    session_number: 1,
    url: 'https://hub/new',
    message: '',
  });
  services.openNotebookSession.mockResolvedValue({
    session_number: 0,
    url: 'https://hub/open',
    message: '',
  });
  services.stopNotebookSession.mockResolvedValue({ session_number: 0, url: '', message: '' });
});

describe('useJupyterHubSessions launching', () => {
  it('does not fetch the sessions until it needs them', () => {
    setup([session()]);
    expect(services.listNotebookSessions).not.toHaveBeenCalled();
  });

  it('starts a new session in the chosen size', async () => {
    const { hook } = setup([session()]);
    await act(() => hook.result.current.openJupyterHub({ profile: 'large' }));
    expect(services.startNotebookSession).toHaveBeenCalledWith(
      expect.objectContaining({ ...SCOPE, profile: 'large' })
    );
    expect(services.openNotebookSession).not.toHaveBeenCalled();
    expect(services.listNotebookSessions).not.toHaveBeenCalled();
    expect(window.open).toHaveBeenCalledWith('https://hub/new', '_blank');
    expect(notification.success).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Notebook starting' })
    );
  });

  it('opens the chosen session', async () => {
    const { hook } = setup();
    await act(() => hook.result.current.openJupyterHub({ sessionNumber: 2 }));
    expect(services.openNotebookSession).toHaveBeenCalledWith(2, expect.objectContaining(SCOPE));
    expect(services.startNotebookSession).not.toHaveBeenCalled();
    expect(window.open).toHaveBeenCalledWith('https://hub/open', '_blank');
    expect(notification.success).not.toHaveBeenCalled();
  });

  it('fetches the sessions on click to reuse one, even before any list was loaded', async () => {
    const { hook } = setup([session({ session_number: 1 })]);
    await act(() => hook.result.current.openJupyterHub({ reuseExisting: true }));
    expect(services.listNotebookSessions).toHaveBeenCalledTimes(1);
    expect(services.openNotebookSession).toHaveBeenCalledWith(1, expect.anything());
    expect(services.startNotebookSession).not.toHaveBeenCalled();
  });

  it('reuses a session that is still starting', async () => {
    const { hook } = setup([session({ state: 'starting' })]);
    await act(() => hook.result.current.openJupyterHub({ reuseExisting: true }));
    expect(services.openNotebookSession).toHaveBeenCalledWith(0, expect.anything());
    expect(services.startNotebookSession).not.toHaveBeenCalled();
  });

  it('starts a new session instead of reusing one that is stopping or a sandbox', async () => {
    const { hook } = setup([
      session({ state: 'stopping' }),
      session({ kind: 'sandbox', session_number: null }),
    ]);
    await act(() => hook.result.current.openJupyterHub({ reuseExisting: true }));
    expect(services.openNotebookSession).not.toHaveBeenCalled();
    expect(services.startNotebookSession).toHaveBeenCalledTimes(1);
  });

  it('does not reuse a session listed for another cloud', async () => {
    const { hook } = setup([session()]);
    await act(() => hook.result.current.launch({ cloud: 'aws', reuseExisting: true }));
    expect(services.openNotebookSession).not.toHaveBeenCalled();
    expect(services.startNotebookSession).toHaveBeenCalledWith(
      expect.objectContaining({ cloud: 'aws' })
    );
  });

  it('starts only one session on a double click', async () => {
    const { hook } = setup();
    await act(async () => {
      await Promise.all([
        hook.result.current.openJupyterHub({ profile: 'small' }),
        hook.result.current.openJupyterHub({ profile: 'small' }),
      ]);
    });
    expect(services.startNotebookSession).toHaveBeenCalledTimes(1);
  });

  it('tells every button that a launch from another one is running', async () => {
    const client = newClient();
    const { hook: header } = setup([], client);
    const { hook: drawer } = setup([], client);
    const start = deferred<unknown>();
    services.startNotebookSession.mockReturnValueOnce(start.promise);
    let first: Promise<void> | undefined;
    act(() => {
      first = drawer.result.current.openJupyterHub();
    });
    await waitFor(() => expect(header.result.current.launchBusy).toBe(true));
    expect(header.result.current.pendingLaunch).toBeUndefined();
    expect(drawer.result.current.pendingLaunch).toEqual({});
    await act(async () => {
      start.resolve({ session_number: 0, url: 'https://hub/new', message: '' });
      await first;
    });
    await waitFor(() => expect(header.result.current.launchBusy).toBe(false));
  });

  it('does not start a second session from another button while one is starting', async () => {
    const client = newClient();
    const { hook: header } = setup([], client);
    const { hook: drawer } = setup([], client);
    const start = deferred<unknown>();
    services.startNotebookSession.mockReturnValueOnce(start.promise);

    let first: Promise<void> | undefined;
    act(() => {
      first = header.result.current.openJupyterHub();
    });
    await act(() => drawer.result.current.openJupyterHub());
    await act(async () => {
      start.resolve({ session_number: 0, url: 'https://hub/new', message: '' });
      await first;
    });
    expect(services.startNotebookSession).toHaveBeenCalledTimes(1);
  });

  it('shows a link when the browser blocks the new tab', async () => {
    vi.mocked(window.open).mockReturnValue(null);
    const { hook } = setup();
    await act(() => hook.result.current.openJupyterHub());
    expect(notification.info).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Notebook starting',
        description: expect.anything(),
        duration: 0,
      })
    );
    expect(notification.success).not.toHaveBeenCalled();
  });

  it('does not open a URL that is not https', async () => {
    services.startNotebookSession.mockResolvedValue({
      session_number: 1,
      url: 'javascript:alert(1)',
      message: '',
    });
    const { hook } = setup();
    await act(() => hook.result.current.openJupyterHub());
    expect(window.open).not.toHaveBeenCalled();
    expect(notification.error).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Failed to open JupyterHub' })
    );
  });

  it('shows the hint of the service when starting fails', async () => {
    services.startNotebookSession.mockRejectedValue(
      Error('x', { cause: { hint: 'You reached the maximum number of concurrent sessions' } })
    );
    const { hook } = setup();
    await act(() => hook.result.current.openJupyterHub({ profile: 'small' }));
    expect(notification.error).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'You reached the maximum number of concurrent sessions' })
    );
    expect(window.open).not.toHaveBeenCalled();
  });

  it('reports the launch it runs while it runs', async () => {
    const { hook } = setup();
    const start = deferred<unknown>();
    services.startNotebookSession.mockReturnValueOnce(start.promise);
    let launching: Promise<void> | undefined;
    act(() => {
      launching = hook.result.current.openJupyterHub({ profile: 'small' });
    });
    await waitFor(() => expect(hook.result.current.pendingLaunch).toEqual({ profile: 'small' }));
    await act(async () => {
      start.resolve({ session_number: 0, url: 'https://hub/new', message: '' });
      await launching;
    });
    await waitFor(() => expect(hook.result.current.pendingLaunch).toBeUndefined());
  });
});

describe('useJupyterHubSessions stopping', () => {
  it('keeps a session marked as stopping until the refreshed list arrives', async () => {
    const hook = setupWithOpenPanel([session()]);
    await waitFor(() => expect(hook.result.current.list.data?.sessions).toHaveLength(1));
    const list = deferred<unknown>();
    services.listNotebookSessions.mockReturnValueOnce(list.promise);

    let stopping: Promise<void> | undefined;
    act(() => {
      stopping = Promise.resolve(hook.result.current.hub.panel.onStopSession(0));
    });
    await waitFor(() => expect(services.listNotebookSessions).toHaveBeenCalledTimes(2));
    expect(hook.result.current.hub.panel.stoppingSessions).toEqual([0]);

    await act(async () => {
      list.resolve({ sessions: [], max_sessions: 3 });
      await stopping;
    });
    await waitFor(() => expect(hook.result.current.hub.panel.stoppingSessions).toEqual([]));
    expect(hook.result.current.list.data?.sessions).toHaveLength(0);
  });

  it('stops a second session while the first one is stopping', async () => {
    const { hook } = setup([session(), session({ session_number: 1 })]);
    const first = deferred<unknown>();
    services.stopNotebookSession.mockReturnValueOnce(first.promise);

    act(() => {
      hook.result.current.panel.onStopSession(0);
    });
    await act(async () => {
      hook.result.current.panel.onStopSession(1);
    });
    await waitFor(() => expect(hook.result.current.panel.stoppingSessions).toEqual([0]));
    expect(services.stopNotebookSession).toHaveBeenCalledTimes(2);
    expect(services.stopNotebookSession).toHaveBeenLastCalledWith(1, SCOPE);
    await act(async () => first.resolve({ session_number: 0, url: '', message: '' }));
  });

  it('sends one stop per session even when asked twice', async () => {
    const { hook } = setup([session()]);
    const first = deferred<unknown>();
    services.stopNotebookSession.mockReturnValueOnce(first.promise);
    act(() => {
      hook.result.current.panel.onStopSession(0);
    });
    await act(async () => {
      hook.result.current.panel.onStopSession(0);
    });
    expect(services.stopNotebookSession).toHaveBeenCalledTimes(1);
    await act(async () => first.resolve({ session_number: 0, url: '', message: '' }));
  });

  it('reports a failed stop', async () => {
    services.stopNotebookSession.mockRejectedValue(
      Error('x', { cause: { detail: 'Gone', status: 404 } })
    );
    const { hook } = setup([session()]);
    await act(async () => hook.result.current.panel.onStopSession(0));
    expect(notification.error).toHaveBeenCalledWith(expect.objectContaining({ message: 'Gone' }));
  });
});

describe('useJupyterHubSessions panels', () => {
  it('loads the activity of a session for the stop confirmation', async () => {
    const { hook } = setup();
    services.getNotebookSessionActivity.mockResolvedValue({ reachable: false });
    await hook.result.current.panel.activityQuery(2).queryFn();
    expect(services.getNotebookSessionActivity).toHaveBeenCalledWith(2, SCOPE);
  });

  it('builds panels for each mode', () => {
    const { hook } = setup();
    expect(hook.result.current.panel.mode).toBe('hub');
    expect(hook.result.current.panelFor('notebook', vi.fn()).mode).toBe('notebook');
  });
});

describe('useRunNotebook', () => {
  const ASSETS = [{ id: 'a', label: 'jupyter_notebook', path: 'nb/a.ipynb' }];

  function setupRun(type: TNotebookEntityType = EntityTypeDict.AnalysisNotebookTemplate) {
    services.listNotebookSessions.mockResolvedValue({ sessions: [], max_sessions: 3 });
    virtualLab.getVirtualLab.mockResolvedValue({ compute_cell: 'cell_a' });
    services.getNotebookProfiles.mockResolvedValue({ profiles: [], default_profile: null });
    return renderHook(
      // biome-ignore lint/suspicious/noExplicitAny: minimal asset for the test
      () => useRunNotebook({ id: 'tpl', type, assets: ASSETS as any }),
      { wrapper: wrapperFor(newClient()) }
    );
  }

  it('runs the notebook and marks the run button as busy', async () => {
    const hook = setupRun();
    await waitFor(() => expect(hook.result.current.virtualLabData).toBeDefined());
    const start = deferred<unknown>();
    services.startNotebookSession.mockReturnValueOnce(start.promise);

    let running: Promise<void> | undefined;
    act(() => {
      running = hook.result.current.run({ profile: 'small' });
    });
    await waitFor(() => expect(hook.result.current.runningTarget).toBe('default'));
    expect(services.startNotebookSession).toHaveBeenCalledWith(
      expect.objectContaining({
        profile: 'small',
        notebook: { id: 'tpl', type: EntityTypeDict.AnalysisNotebookTemplate },
      })
    );

    await act(async () => {
      start.resolve({ session_number: 0, url: 'https://hub/new', message: '' });
      await running;
    });
    await waitFor(() => expect(hook.result.current.runningTarget).toBeNull());
  });

  it('runs the notebook in a session picked from the panel through the run button', async () => {
    const hook = setupRun();
    await waitFor(() => expect(hook.result.current.virtualLabData).toBeDefined());
    const open = deferred<unknown>();
    services.openNotebookSession.mockReturnValueOnce(open.promise);

    expect(hook.result.current.runSessionPanel.mode).toBe('notebook');
    act(() => {
      hook.result.current.runSessionPanel.onOpenSession(1);
    });
    await waitFor(() => expect(hook.result.current.runningTarget).toBe('default'));
    expect(services.openNotebookSession).toHaveBeenCalledWith(
      1,
      expect.objectContaining({
        notebook: { id: 'tpl', type: EntityTypeDict.AnalysisNotebookTemplate },
      })
    );
    await act(async () =>
      open.resolve({ session_number: 1, url: 'https://hub/open', message: '' })
    );
  });

  it('runs a result as a result', async () => {
    const hook = setupRun(EntityTypeDict.AnalysisNotebookResult);
    await waitFor(() => expect(hook.result.current.virtualLabData).toBeDefined());
    services.startNotebookSession.mockResolvedValueOnce({
      session_number: 0,
      url: 'u',
      message: '',
    });
    await act(async () => {
      await hook.result.current.run();
    });
    expect(services.startNotebookSession).toHaveBeenCalledWith(
      expect.objectContaining({
        notebook: { id: 'tpl', type: EntityTypeDict.AnalysisNotebookResult },
      })
    );
  });
});
