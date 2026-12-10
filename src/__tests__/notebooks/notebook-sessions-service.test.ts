import { beforeEach, describe, expect, it, vi } from 'vitest';

const authFetchMock = vi.hoisted(() => vi.fn());
const noRetryMock = vi.hoisted(() => vi.fn());

vi.mock('@/auth-fetch', () => ({
  default: authFetchMock,
  authFetchWithoutRetry: noRetryMock,
  getSession: vi.fn(),
}));

vi.mock('@/config', () => ({ config: { NOTEBOOK_API_URL: 'http://svc/api/notebook_service' } }));

import { EntityTypeDict } from '@/api/entitycore/types/entity-type';
import {
  getNotebookSessionActivity,
  listNotebookSessions,
  openNotebookSession,
  startNotebookSession,
  stopNotebookSession,
} from '@/services/notebooks';

const SCOPE = { vlabId: 'vlab', projectId: 'proj', cloud: 'aws' };

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status });

describe('notebook sessions client', () => {
  beforeEach(() => {
    authFetchMock.mockReset();
    noRetryMock.mockReset();
    noRetryMock.mockImplementation((...args: unknown[]) => authFetchMock(...args));
  });

  it('does not retry the start request, which starts a session each time', async () => {
    authFetchMock.mockImplementation(async () =>
      jsonResponse(200, { session_number: 0, url: 'u', message: '' })
    );
    await startNotebookSession(SCOPE);
    expect(noRetryMock).toHaveBeenCalledTimes(1);
    noRetryMock.mockClear();
    await openNotebookSession(0, SCOPE);
    await stopNotebookSession(0, SCOPE);
    expect(noRetryMock).not.toHaveBeenCalled();
  });

  it('skips the listed sessions it does not recognise', async () => {
    const sandbox = {
      session_number: null,
      kind: 'sandbox',
      state: 'running',
      profile: 'sandbox',
      started_on: null,
      url: 'u',
    };
    authFetchMock.mockResolvedValue(jsonResponse(200, { sessions: [sandbox], max_sessions: 3 }));
    await expect(listNotebookSessions(SCOPE)).resolves.toEqual({
      sessions: [sandbox],
      max_sessions: 3,
    });

    const notebook = { ...sandbox, kind: 'notebook', session_number: 0 };
    authFetchMock.mockResolvedValue(
      jsonResponse(200, {
        sessions: [
          notebook,
          { ...notebook, session_number: 1, state: 'hibernating' },
          { ...notebook, kind: 'gpu' },
          { ...sandbox, kind: 'notebook' },
        ],
        max_sessions: 3,
      })
    );
    await expect(listNotebookSessions(SCOPE)).resolves.toEqual({
      sessions: [notebook],
      max_sessions: 3,
    });

    authFetchMock.mockResolvedValue(jsonResponse(200, { sessions: 'nope', max_sessions: 3 }));
    await expect(listNotebookSessions(SCOPE)).rejects.toThrow();
  });

  it('lists sessions with the project in the query string', async () => {
    authFetchMock.mockResolvedValue(jsonResponse(200, { sessions: [], max_sessions: 3 }));
    await expect(listNotebookSessions(SCOPE)).resolves.toEqual({ sessions: [], max_sessions: 3 });
    const [url, init] = authFetchMock.mock.calls[0];
    expect(url).toBe(
      'http://svc/api/notebook_service/sessions?vlabId=vlab&projectId=proj&cloud=aws'
    );
    expect(init.method).toBe('GET');
  });

  it('starts a session with a profile and a notebook', async () => {
    authFetchMock.mockResolvedValue(
      jsonResponse(200, { session_number: 1, url: 'u', message: 'm' })
    );
    await startNotebookSession({
      ...SCOPE,
      profile: 'large',
      notebook: { id: 'tpl', type: EntityTypeDict.AnalysisNotebookTemplate },
    });
    const [url, init] = authFetchMock.mock.calls[0];
    expect(url).toBe('http://svc/api/notebook_service/sessions');
    expect(JSON.parse(init.body)).toEqual({
      ...SCOPE,
      profile: 'large',
      notebook_entity_id: 'tpl',
      notebook_entity_type: EntityTypeDict.AnalysisNotebookTemplate,
    });
  });

  it('opens a result notebook in an existing session', async () => {
    authFetchMock.mockResolvedValue(
      jsonResponse(200, { session_number: 2, url: 'u', message: 'm' })
    );
    await openNotebookSession(2, {
      ...SCOPE,
      notebook: { id: 'res', type: EntityTypeDict.AnalysisNotebookResult },
    });
    expect(JSON.parse(authFetchMock.mock.calls[0][1].body)).toEqual({
      ...SCOPE,
      notebook_entity_id: 'res',
      notebook_entity_type: EntityTypeDict.AnalysisNotebookResult,
    });
  });

  it('omits profile and notebook when not given', async () => {
    authFetchMock.mockResolvedValue(
      jsonResponse(200, { session_number: 0, url: 'u', message: 'm' })
    );
    await startNotebookSession(SCOPE);
    expect(JSON.parse(authFetchMock.mock.calls[0][1].body)).toEqual(SCOPE);
  });

  it('opens an existing session by number', async () => {
    authFetchMock.mockResolvedValue(
      jsonResponse(200, { session_number: 2, url: 'u', message: 'm' })
    );
    await openNotebookSession(2, SCOPE);
    expect(authFetchMock.mock.calls[0][0]).toBe('http://svc/api/notebook_service/sessions/2/open');
  });

  it('stops a session with DELETE', async () => {
    authFetchMock.mockResolvedValue(
      jsonResponse(200, { session_number: 2, url: '', message: 'm' })
    );
    await stopNotebookSession(2, SCOPE);
    const [url, init] = authFetchMock.mock.calls[0];
    expect(url).toBe(
      'http://svc/api/notebook_service/sessions/2?vlabId=vlab&projectId=proj&cloud=aws'
    );
    expect(init.method).toBe('DELETE');
  });

  it('fetches what is open in a session', async () => {
    const activity = { reachable: true, notebooks: [], terminals: [] };
    authFetchMock.mockResolvedValue(jsonResponse(200, activity));
    await expect(getNotebookSessionActivity(1, SCOPE)).resolves.toEqual(activity);
    const [url, init] = authFetchMock.mock.calls[0];
    expect(url).toBe(
      'http://svc/api/notebook_service/sessions/1/activity?vlabId=vlab&projectId=proj&cloud=aws'
    );
    expect(init.method).toBe('GET');
  });

  it('turns the session limit status into a readable hint', async () => {
    authFetchMock.mockResolvedValue(jsonResponse(470, { detail: 'Maximum of 3' }));
    await expect(startNotebookSession(SCOPE)).rejects.toMatchObject({
      cause: { error_code: 'SESSION_LIMIT_REACHED' },
    });
  });

  it('keeps the credits error recognisable', async () => {
    authFetchMock.mockResolvedValue(jsonResponse(461, { detail: 'x' }));
    await expect(startNotebookSession(SCOPE)).rejects.toMatchObject({
      cause: { error_code: 'INSUFFICIENT_FUNDS_ERROR' },
    });
  });

  it('surfaces the service detail for other errors', async () => {
    authFetchMock.mockResolvedValue(jsonResponse(404, { detail: 'No session 5 in this project' }));
    await expect(openNotebookSession(5, SCOPE)).rejects.toMatchObject({
      cause: { detail: 'No session 5 in this project', status: 404 },
    });
  });
});
