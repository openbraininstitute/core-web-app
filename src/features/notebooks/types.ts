import type { INotebookSessionActivity, TNotebookSessionsResponse } from '@/services/notebooks';

/**
 * `Notebook`: running sessions are offered to run the current notebook in.
 * `Hub`: they are offered to go back to, as they are.
 */
export const SessionPanelMode = { Notebook: 'notebook', Hub: 'hub' } as const;
export type TSessionPanelMode = (typeof SessionPanelMode)[keyof typeof SessionPanelMode];

export const HubTabOutcome = { Opened: 'opened', Blocked: 'blocked', Invalid: 'invalid' } as const;
export type THubTabOutcome = (typeof HubTabOutcome)[keyof typeof HubTabOutcome];

export type TQueryOptions<T> = {
  queryKey: readonly unknown[];
  queryFn: () => Promise<T>;
  enabled?: boolean;
};

export type TSessionActivityQuery = (
  sessionNumber: number
) => TQueryOptions<INotebookSessionActivity>;

export type TSessionPanelProps = {
  mode: TSessionPanelMode;
  sessionsQuery: TQueryOptions<TNotebookSessionsResponse>;
  /** Sessions with a stop request in flight. */
  stoppingSessions: number[];
  onOpenSession: (sessionNumber: number) => void;
  onStopSession: (sessionNumber: number) => void;
  activityQuery: TSessionActivityQuery;
};

export const KernelState = { Busy: 'busy', Starting: 'starting', Idle: 'idle' } as const;

export type TJupyterHubSessions = ReturnType<
  typeof import('@/features/notebooks/hooks/use-run-notebook').useJupyterHubSessions
>;
