import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SessionSizePanel } from '@/features/notebooks/components/session-size-panel';

import type { TSessionPanelProps } from '@/features/notebooks/types';
import type {
  INotebookSessionActivity,
  NotebookProfile,
  TNotebookSession,
} from '@/services/notebooks';

const profile = (name: string, display_name: string): NotebookProfile => ({
  name,
  display_name,
  description: '1 CPU, 2 GB RAM',
  requests_cpu: null,
  limits_cpu: null,
  requests_memory: null,
  limits_memory: null,
});

const PROFILES = [profile('small', 'S'), profile('large', 'L')];

const session = (overrides: Partial<TNotebookSession> = {}): TNotebookSession =>
  ({
    session_number: 0,
    kind: 'notebook',
    state: 'running',
    profile: 'small',
    started_on: new Date(Date.now() - 5 * 60_000).toISOString(),
    url: 'https://hub/user/x/abc',
    ...overrides,
  }) as TNotebookSession;

const ACTIVITY: INotebookSessionActivity = {
  reachable: true,
  notebooks: [
    {
      path: 'work/analysis.ipynb',
      type: 'notebook',
      kernel_name: 'python3',
      execution_state: 'busy',
      last_activity: null,
    },
    {
      path: 'plots.ipynb',
      type: 'notebook',
      kernel_name: 'python3',
      execution_state: 'idle',
      last_activity: new Date(Date.now() - 12 * 60_000).toISOString(),
    },
  ],
  terminals: [{ name: '1', last_activity: null }],
};

function renderPanel({
  sessions = [],
  maxSessions = 3,
  activity = async () => ACTIVITY,
  list,
  ...overrides
}: Partial<TSessionPanelProps> & {
  sessions?: TNotebookSession[];
  maxSessions?: number;
  activity?: () => Promise<INotebookSessionActivity>;
  list?: () => Promise<{ sessions: TNotebookSession[]; max_sessions: number }>;
} = {}) {
  const props = {
    onSelect: vi.fn(),
    onClose: vi.fn(),
    onOpenSession: vi.fn(),
    onStopSession: vi.fn(),
    activityFn: vi.fn(activity),
  };
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const panel: TSessionPanelProps = {
    mode: 'notebook',
    sessionsQuery: {
      queryKey: ['sessions'],
      queryFn: list ?? (async () => ({ sessions, max_sessions: maxSessions })),
    },
    stoppingSessions: [],
    onOpenSession: props.onOpenSession,
    onStopSession: props.onStopSession,
    activityQuery: (n) => ({ queryKey: ['activity', n], queryFn: props.activityFn }),
    ...overrides,
  };
  render(
    <QueryClientProvider client={client}>
      <SessionSizePanel
        profiles={PROFILES}
        defaultProfile="small"
        sessionPanel={panel}
        onSelect={props.onSelect}
        onClose={props.onClose}
      />
    </QueryClientProvider>
  );
  return { ...props, client };
}

const sessionsLoaded = () => screen.findByTestId('notebook-running-sessions');

describe('SessionSizePanel sessions', () => {
  it('disables the sizes while the sessions load', async () => {
    let release: () => void = () => {};
    renderPanel({
      list: () =>
        new Promise((resolve) => {
          release = () => resolve({ sessions: [session()], max_sessions: 3 });
        }),
    });
    expect(screen.getByTestId('notebook-sessions-loading')).toBeTruthy();
    expect((screen.getByTestId('notebook-profile-large') as HTMLButtonElement).disabled).toBe(true);
    await act(async () => release());
    await sessionsLoaded();
    expect(screen.queryByTestId('notebook-sessions-loading')).toBeNull();
    expect((screen.getByTestId('notebook-profile-large') as HTMLButtonElement).disabled).toBe(
      false
    );
  });

  it('says it could not load the sessions and still lets the user start one', async () => {
    const props = renderPanel({
      list: async () => {
        throw Error('x');
      },
    });
    expect(await screen.findByTestId('notebook-sessions-error')).toBeTruthy();
    expect(screen.queryByTestId('notebook-sessions-loading')).toBeNull();
    fireEvent.click(screen.getByTestId('notebook-profile-large'));
    expect(props.onSelect).toHaveBeenCalledWith('large');
  });

  it('keeps the sizes usable when a poll runs after a failed first load', async () => {
    let fail = true;
    let release: () => void = () => {};
    const { client } = renderPanel({
      list: () =>
        fail
          ? Promise.reject(Error('x'))
          : new Promise((resolve) => {
              release = () => resolve({ sessions: [session()], max_sessions: 3 });
            }),
    });
    expect(await screen.findByTestId('notebook-sessions-error')).toBeTruthy();

    fail = false;
    act(() => {
      client.refetchQueries({ queryKey: ['sessions'] });
    });
    await waitFor(() => expect(client.isFetching({ queryKey: ['sessions'] })).toBe(1));
    expect(screen.queryByTestId('notebook-sessions-loading')).toBeNull();
    expect(screen.getByTestId('notebook-sessions-error')).toBeTruthy();
    expect((screen.getByTestId('notebook-profile-large') as HTMLButtonElement).disabled).toBe(
      false
    );

    await act(async () => release());
    await sessionsLoaded();
    expect(screen.queryByTestId('notebook-sessions-error')).toBeNull();
  });

  it('keeps the list and shows no error when a later poll fails', async () => {
    let fail = false;
    const { client } = renderPanel({
      list: async () => {
        if (fail) throw Error('x');
        return { sessions: [session()], max_sessions: 3 };
      },
    });
    await sessionsLoaded();
    fail = true;
    await act(async () => {
      await client.refetchQueries({ queryKey: ['sessions'] });
    });
    await waitFor(() => expect(client.getQueryState(['sessions'])?.status).toBe('error'));
    await act(async () => {});
    expect(screen.getByTestId('notebook-running-sessions')).toBeTruthy();
    expect(screen.queryByTestId('notebook-sessions-error')).toBeNull();
  });

  it('shows only the size picker when no notebook session is running', async () => {
    renderPanel({ sessions: [session({ kind: 'sandbox', session_number: null })] });
    await waitFor(() => expect(screen.getByText('Choose session size')).toBeTruthy());
    expect(screen.queryByTestId('notebook-running-sessions')).toBeNull();
    expect(screen.queryByText('Stopping…')).toBeNull();
  });

  it.each([
    [
      'notebook',
      'Run this notebook in an existing session',
      'Run here',
      'Open this notebook in this session',
      'Or start a new session',
    ],
    [
      'hub',
      'Your running sessions',
      'Open',
      'Open this session in JupyterHub',
      'Start a new session',
    ],
  ] as const)('labels the sessions for the %s button', async (mode, heading, button, tooltip, next) => {
    renderPanel({ mode, sessions: [session()] });
    await sessionsLoaded();
    expect(screen.getByText(heading)).toBeTruthy();
    expect(screen.getByText(next)).toBeTruthy();
    const open = screen.getByTestId('notebook-session-open-0');
    expect(open.textContent).toBe(button);
    expect(open.getAttribute('title')).toBe(tooltip);
  });

  it('closes the menu and opens the picked session', async () => {
    const props = renderPanel({
      sessions: [session(), session({ session_number: 1, profile: 'large' })],
    });
    await sessionsLoaded();
    expect(screen.getByText('Session 2')).toBeTruthy();
    fireEvent.click(screen.getByTestId('notebook-session-open-1'));
    expect(props.onClose).toHaveBeenCalled();
    expect(props.onOpenSession).toHaveBeenCalledWith(1);
    expect(props.onSelect).not.toHaveBeenCalled();
  });

  it('closes the menu and starts a new session in the picked size', async () => {
    const props = renderPanel({ sessions: [session()] });
    await sessionsLoaded();
    fireEvent.click(screen.getByTestId('notebook-profile-large'));
    expect(props.onClose).toHaveBeenCalled();
    expect(props.onSelect).toHaveBeenCalledWith('large');
  });

  it('blocks new sessions at the limit but still allows opening, and ignores sandboxes', async () => {
    const props = renderPanel({
      maxSessions: 1,
      sessions: [session(), session({ kind: 'sandbox', session_number: null })],
    });
    expect(await screen.findByTestId('notebook-session-limit')).toBeTruthy();
    expect((screen.getByTestId('notebook-profile-large') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByTestId('notebook-session-open-0'));
    expect(props.onOpenSession).toHaveBeenCalledWith(0);
  });

  it('does not count sandboxes towards the limit', async () => {
    renderPanel({ maxSessions: 1, sessions: [session({ kind: 'sandbox', session_number: null })] });
    await waitFor(() => expect(screen.getByText('Choose session size')).toBeTruthy());
    expect(screen.queryByTestId('notebook-session-limit')).toBeNull();
  });

  it('shows only the sessions being stopped as stopping', async () => {
    renderPanel({
      sessions: [
        session(),
        session({ session_number: 1 }),
        session({ session_number: 2, state: 'stopping' }),
      ],
      stoppingSessions: [1],
    });
    await sessionsLoaded();
    expect(screen.getAllByText('Stopping…')).toHaveLength(2);
    expect(screen.getByTestId('notebook-session-0').textContent).not.toContain('Stopping');
    for (const n of [1, 2]) {
      expect((screen.getByTestId(`notebook-session-open-${n}`) as HTMLButtonElement).disabled).toBe(
        true
      );
      expect((screen.getByTestId(`notebook-session-stop-${n}`) as HTMLButtonElement).disabled).toBe(
        true
      );
    }
  });

  it('does not allow stopping a session that is still starting', async () => {
    renderPanel({ sessions: [session({ state: 'starting', started_on: null })] });
    await sessionsLoaded();
    expect(screen.getByText('Starting…')).toBeTruthy();
    expect((screen.getByTestId('notebook-session-stop-0') as HTMLButtonElement).disabled).toBe(
      true
    );
  });

  it('marks the default size with a tag only', async () => {
    renderPanel({ sessions: [session()] });
    await sessionsLoaded();
    const small = screen.getByTestId('notebook-profile-small');
    expect(small.textContent).toContain('Default');
    expect(small.className).toBe(screen.getByTestId('notebook-profile-large').className);
  });
});

describe('SessionSizePanel stop confirmation', () => {
  const askToStop = async (props: Parameters<typeof renderPanel>[0] = {}) => {
    const handlers = renderPanel({
      sessions: [session({ session_number: 1, profile: 'large' })],
      ...props,
    });
    await sessionsLoaded();
    fireEvent.click(screen.getByTestId('notebook-session-stop-1'));
    await screen.findByText('Stop “Session 2” (L)?');
    return handlers;
  };

  it('asks before stopping and focuses Cancel', async () => {
    const props = await askToStop();
    expect(props.onStopSession).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByTestId('notebook-stop-dialog-cancel'))
    );
    fireEvent.click(screen.getByTestId('notebook-stop-dialog-confirm'));
    expect(props.onStopSession).toHaveBeenCalledWith(1);
  });

  it('does not stop the session when cancelled', async () => {
    const props = await askToStop();
    fireEvent.click(screen.getByTestId('notebook-stop-dialog-cancel'));
    expect(props.onStopSession).not.toHaveBeenCalled();
  });

  it('lists the open notebooks and terminals of the session', async () => {
    const props = await askToStop();
    const activity = await screen.findByTestId('notebook-stop-dialog-activity');
    expect(props.activityFn).toHaveBeenCalledTimes(1);
    expect(activity.textContent).toContain('analysis.ipynb');
    expect(activity.textContent).toContain('Running');
    expect(activity.textContent).toContain('Idle, last active 12 minutes ago');
    expect(activity.textContent).toContain('1 open terminal');
    expect(screen.getByTitle('work/analysis.ipynb')).toBeTruthy();
    expect(screen.getByText('Unsaved work will be lost.')).toBeTruthy();
  });

  it('says so when nothing is open', async () => {
    await askToStop({ activity: async () => ({ reachable: true, notebooks: [], terminals: [] }) });
    expect(await screen.findByTestId('notebook-stop-dialog-activity-empty')).toBeTruthy();
  });

  it.each([
    ['the server is unreachable', async () => ({ ...ACTIVITY, reachable: false })],
    [
      'the request fails',
      async (): Promise<INotebookSessionActivity> => {
        throw Error('x');
      },
    ],
  ])('says it could not check when %s', async (_label, activity) => {
    await askToStop({ activity });
    expect(await screen.findByTestId('notebook-stop-dialog-activity-unavailable')).toBeTruthy();
    expect(screen.getByTestId('notebook-stop-dialog-confirm')).toBeTruthy();
  });

  it('does not load the activity until a stop is requested', async () => {
    const props = renderPanel({ sessions: [session()] });
    await sessionsLoaded();
    expect(props.activityFn).not.toHaveBeenCalled();
  });
});

describe('SessionSizePanel start time', () => {
  afterEach(() => vi.useRealTimers());

  it('keeps "Started … ago" up to date while the panel stays open', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-11-23T12:00:00Z'));
    renderPanel({ sessions: [session({ started_on: '2026-11-23T11:55:00Z' })] });
    expect(await screen.findByText('Started 5 minutes ago')).toBeTruthy();
    act(() => vi.advanceTimersByTime(2 * 60_000));
    expect(screen.getByText('Started 7 minutes ago')).toBeTruthy();
  });
});
