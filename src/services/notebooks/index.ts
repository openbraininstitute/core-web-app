import { z } from 'zod';

import authFetch, { authFetchWithoutRetry, getSession } from '@/auth-fetch';
import { config } from '@/config';
import { assertApiResponse } from '@/util/utils';

import type { EntityTypeDict } from '@/api/entitycore/types/entity-type';

export type NotebookStartResponse = {
  message: string;
  url: string;
};

/** A single selectable session size, as advertised by GET /profiles. */
export interface NotebookProfile {
  name: string;
  /** Friendly short label for the UI (e.g. "S", "M", "L", "XL"). */
  display_name: string | null;
  /** Human-readable description for the UI (e.g. "M: 2 CPU, 4 GB RAM"). */
  description: string | null;
  requests_cpu: string | null;
  limits_cpu: string | null;
  requests_memory: string | null;
  limits_memory: string | null;
}

/** Response of GET /profiles: the selectable sizes and the default used when none is sent. */
export interface NotebookProfilesResponse {
  default_profile: string | null;
  profiles: NotebookProfile[];
}

export interface NotebookStartInNumberedPodRequest {
  analysis_notebook_template_id: string;
  analysis_notebook_template_filename: string;
  vlabId: string;
  projectId: string;
  session: {
    idToken: string;
    accessToken: string;
    user: {
      email: string;
      id: string;
      name: string;
      username: string;
    };
  };
  podNumber: number;
  cloud: string;
  grading?: NotebookGradingLaunch;
  /** Optional session size profile name (see getNotebookProfiles). Omit for the default size. */
  profile?: string;
}

export interface NotebookGradingLaunch {
  token: string;
  assignment_id: string;
}

const KNOWN_NOTEBOOK_ERRORS: Record<number, { name: string; error_code: string; hint: string }> = {
  460: {
    name: 'AccountingReservationError',
    error_code: 'ACCOUNTING_RESERVATION_ERROR',
    hint: 'No reservation could be made in the accounting service',
  },
  461: {
    name: 'InsufficientFundsError',
    error_code: 'INSUFFICIENT_FUNDS_ERROR',
    hint: 'Not enough credits to run the notebook',
  },
  462: {
    name: 'JupyterError',
    error_code: 'JUPYTER_ERROR',
    hint: 'The notebook could not be launched in Jupyter',
  },
  470: {
    name: 'SessionLimitReached',
    error_code: 'SESSION_LIMIT_REACHED',
    hint: 'You reached the maximum number of concurrent sessions in this project. Stop one to start another.',
  },
};

function throwIfKnownNotebookError(res: Response) {
  const known = res.ok ? undefined : KNOWN_NOTEBOOK_ERRORS[res.status];
  if (known) {
    throw Error(known.name, { cause: { error_code: known.error_code, hint: known.hint } });
  }
}

/**
 * Open a specific analysis notebook template in JupyterHub
 * @param id ID of the analysis notebook template in entity cores
 * @param filename filename of the notebook, for now still needed but will be removed in near future as the notebook service can fetch it from entity core
 * @param vlabId  ID of the virtual lab
 * @param projectId ID of the project
 * @param cloud : notebook service accepts 'cell_a', 'aws', 'cell_b', 'azure'
 * @param podNum : a user can have multiple pods, but normally simply 0
 * @param grading : optional grading-launch context. When set, the notebook service writes the
 *   per-assignment launch file in the spawned pod so the in-pod `obi-notebook` module can
 *   call /params and /grade against grading-service.
 * @param profile : optional session size profile name (see getNotebookProfiles). Omit for the default size.
 */
export async function startNotebook(
  id: string,
  filename: string,
  vlabId: string,
  projectId: string,
  cloud: string,
  podNum?: number,
  grading?: NotebookGradingLaunch,
  profile?: string
): Promise<NotebookStartResponse> {
  const session = await getSession();

  if (!session) {
    throw Error('no session found', {
      cause: {
        error_code: 'SESSION_NOT_FOUND',
        hint: 'You need to be logged in to start a notebook',
      },
    });
  }

  const request: NotebookStartInNumberedPodRequest = {
    analysis_notebook_template_id: id,
    analysis_notebook_template_filename: filename,
    vlabId,
    projectId,
    session: {
      idToken: session.idToken,
      accessToken: session.accessToken,
      user: {
        email: session.user.email ?? '',
        id: session.user.id,
        name: session.user.name ?? '',
        username: session.user.username,
      },
    },
    podNumber: podNum === undefined ? 0 : podNum,
    cloud: cloud,
    ...(grading ? { grading } : {}),
    ...(profile ? { profile } : {}),
  };

  const res = await authFetch(
    `${config.NOTEBOOK_API_URL}/analysis_notebook_template/start_in_numbered_pod`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    }
  );

  throwIfKnownNotebookError(res);

  return assertApiResponse(res);
}

/**
 * Fetch the session size profiles the notebook service offers.
 * Use the returned `name` values as the `profile` argument of startNotebook /
 * startNotebookSession, and `default_profile` to preselect the default option.
 */
export async function getNotebookProfiles(): Promise<NotebookProfilesResponse> {
  const res = await authFetch(`${config.NOTEBOOK_API_URL}/profiles`, {
    method: 'GET',
    headers: { 'Content-Type': 'application/json' },
  });

  return assertApiResponse(res);
}

export const NotebookSessionKind = { Notebook: 'notebook', Sandbox: 'sandbox' } as const;

export const NotebookSessionState = {
  Running: 'running',
  Starting: 'starting',
  Stopping: 'stopping',
} as const;

const sessionFields = {
  state: z.enum(NotebookSessionState),
  profile: z.string().nullable(),
  started_on: z.string().nullable(),
  url: z.string(),
};

const NotebookSessionSchema = z.discriminatedUnion('kind', [
  z.object({
    ...sessionFields,
    kind: z.literal(NotebookSessionKind.Notebook),
    session_number: z.number().int(),
  }),
  z.object({
    ...sessionFields,
    kind: z.literal(NotebookSessionKind.Sandbox),
    session_number: z.number().int().nullable(),
  }),
]);

const NotebookSessionsResponseSchema = z.object({
  sessions: z.array(NotebookSessionSchema),
  max_sessions: z.number().int(),
});

/** Entries this client does not recognise (a new state or kind) are skipped, not fatal. */
const LenientSessionsResponseSchema = z.object({
  sessions: z.array(z.unknown()).transform((entries) =>
    entries.flatMap((entry) => {
      const parsed = NotebookSessionSchema.safeParse(entry);
      return parsed.success ? [parsed.data] : [];
    })
  ),
  max_sessions: z.number().int(),
});

export type TNotebookSession = z.infer<typeof NotebookSessionSchema>;
/** A session the user can open or stop, as opposed to an agent sandbox. */
export type TOpenableSession = Extract<
  TNotebookSession,
  { kind: typeof NotebookSessionKind.Notebook }
>;
export type TNotebookSessionState = TNotebookSession['state'];
export type TNotebookSessionsResponse = z.infer<typeof NotebookSessionsResponseSchema>;

export interface INotebookSessionResponse {
  message: string;
  session_number: number;
  url: string;
}

export type TNotebookEntityType =
  | typeof EntityTypeDict.AnalysisNotebookTemplate
  | typeof EntityTypeDict.AnalysisNotebookResult;

/** The template or result whose notebook is written into a session. */
export interface INotebookRef {
  id: string;
  type: TNotebookEntityType;
}

export type TNotebookSessionScope = { vlabId: string; projectId: string; cloud: string };

const sessionsUrl = (path = '') => `${config.NOTEBOOK_API_URL}/sessions${path}`;

const scopeQuery = ({ vlabId, projectId, cloud }: TNotebookSessionScope) =>
  new URLSearchParams({ vlabId, projectId, cloud }).toString();

const notebookFields = (notebook?: INotebookRef) =>
  notebook ? { notebook_entity_id: notebook.id, notebook_entity_type: notebook.type } : {};

async function sessionRequest<T>(
  url: string,
  init: RequestInit,
  fetcher: typeof authFetch = authFetch
): Promise<T> {
  const res = await fetcher(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init.headers },
  });
  throwIfKnownNotebookError(res);
  return assertApiResponse(res);
}

/** Running notebook sessions of the current user in a project, plus agent sandboxes. */
export async function listNotebookSessions(
  scope: TNotebookSessionScope
): Promise<TNotebookSessionsResponse> {
  const data = await sessionRequest(`${sessionsUrl()}?${scopeQuery(scope)}`, { method: 'GET' });
  return LenientSessionsResponseSchema.parse(data);
}

/**
 * Start a new session; the service picks its number and enforces the concurrent limit.
 * Not retried: every request starts another session.
 */
export function startNotebookSession(
  scope: TNotebookSessionScope & { profile?: string; notebook?: INotebookRef }
): Promise<INotebookSessionResponse> {
  const { vlabId, projectId, cloud, profile, notebook } = scope;
  return sessionRequest(
    sessionsUrl(),
    {
      method: 'POST',
      body: JSON.stringify({
        vlabId,
        projectId,
        cloud,
        ...(profile ? { profile } : {}),
        ...notebookFields(notebook),
      }),
    },
    authFetchWithoutRetry
  );
}

/** Open a running session without starting a pod or a new accounting session. */
export function openNotebookSession(
  sessionNumber: number,
  scope: TNotebookSessionScope & { notebook?: INotebookRef }
): Promise<INotebookSessionResponse> {
  const { vlabId, projectId, cloud, notebook } = scope;
  return sessionRequest(sessionsUrl(`/${sessionNumber}/open`), {
    method: 'POST',
    body: JSON.stringify({
      vlabId,
      projectId,
      cloud,
      ...notebookFields(notebook),
    }),
  });
}

export interface INotebookSessionActivity {
  /** False when the session's Jupyter server could not be queried. */
  reachable: boolean;
  notebooks: {
    path: string;
    type: string;
    kernel_name: string | null;
    execution_state: string | null;
    last_activity: string | null;
  }[];
  terminals: { name: string; last_activity: string | null }[];
}

/** Notebooks and terminals open in a running session. */
export function getNotebookSessionActivity(
  sessionNumber: number,
  scope: TNotebookSessionScope
): Promise<INotebookSessionActivity> {
  return sessionRequest(sessionsUrl(`/${sessionNumber}/activity?${scopeQuery(scope)}`), {
    method: 'GET',
  });
}

export function stopNotebookSession(
  sessionNumber: number,
  scope: TNotebookSessionScope
): Promise<INotebookSessionResponse> {
  return sessionRequest(sessionsUrl(`/${sessionNumber}?${scopeQuery(scope)}`), {
    method: 'DELETE',
  });
}
