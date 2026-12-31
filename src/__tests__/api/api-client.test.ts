// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { FakeCacheStorage } from '@/__tests__/utils/fake-caches';
import { authApiClient } from '@/api/api-client';
import { ApiError } from '@/api/error';
import { INTERNAL_QUERY_CACHE_PREFIX } from '@/constants';

const { getSession } = vi.hoisted(() => ({ getSession: vi.fn() }));

vi.mock('@/auth-fetch', () => ({ getSession }));
vi.mock('@/utils/logger', () => ({ log: vi.fn() }));

const ROOT = 'https://api.test/v1';
const CACHE = { enabled: true, cacheName: 'test-bucket', ttlInSeconds: 60 };
const fetchMock = vi.fn<(request: Request) => Promise<Response>>();

const json = (body: unknown, status = 200, contentType = 'application/json') =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': contentType } });

const sent = (call = 0) => fetchMock.mock.calls[call][0];

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  getSession.mockResolvedValue({ accessToken: 'token-1' });
  fetchMock.mockImplementation(async () => json({ ok: true }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  fetchMock.mockReset();
  getSession.mockReset();
});

describe('the request that is sent', () => {
  it.each([
    ['get', 'GET'],
    ['post', 'POST'],
    ['put', 'PUT'],
    ['patch', 'PATCH'],
    ['delete', 'DELETE'],
  ] as const)('%s uses the method %s on the root url', async (name, method) => {
    const api = await authApiClient(ROOT);

    await expect(api[name]('/things')).resolves.toEqual({ ok: true });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(sent().method).toBe(method);
    expect(sent().url).toBe('https://api.test/v1/things');
  });

  it('carries only the session token when the caller gives no headers', async () => {
    const api = await authApiClient(ROOT);

    await api.get('/things');

    expect([...sent().headers]).toEqual([['authorization', 'Bearer token-1']]);
  });

  it('has no authorization header without a session', async () => {
    getSession.mockResolvedValue(null);
    const api = await authApiClient(ROOT);

    await api.get('/things');

    expect([...sent().headers]).toEqual([]);
  });

  it('passes the headers of the caller on, drops undefined ones and lets them win', async () => {
    const api = await authApiClient(ROOT);

    await api.get('/things', {
      headers: { 'project-id': 'p-1', accept: undefined, Authorization: 'Bearer other' },
    });

    expect([...sent().headers]).toEqual([
      ['authorization', 'Bearer other'],
      ['project-id', 'p-1'],
    ]);
  });

  it('adds the query params, repeats arrays and skips empty and internal ones', async () => {
    const api = await authApiClient(ROOT);

    await api.get('/things', {
      queryParams: {
        page: 2,
        exact: false,
        name: 'a b',
        since: null,
        until: undefined,
        id__in: ['x', 'y'],
        [`${INTERNAL_QUERY_CACHE_PREFIX}kind`]: 'only-for-the-key',
      },
    });

    expect(sent().url).toBe(`${ROOT}/things?page=2&exact=false&name=a+b&id__in=x&id__in=y`);
  });

  it('passes the fetch cache mode on', async () => {
    const api = await authApiClient(ROOT);

    await api.get('/things', { cache: 'no-store' });

    expect(sent().cache).toBe('no-store');
  });

  it('sends an object as a JSON string and adds no JSON content type', async () => {
    const api = await authApiClient(ROOT);

    await api.post('/things', { body: { name: 'one' } });

    expect(sent().headers.get('content-type')).toBe('text/plain;charset=UTF-8');
    await expect(sent().json()).resolves.toEqual({ name: 'one' });
  });

  it('sends form data as multipart with its boundary', async () => {
    const body = new FormData();
    body.append('label', 'morphology');
    const api = await authApiClient(ROOT);

    await api.post('/things', { body });

    expect(sent().headers.get('content-type')).toMatch(/^multipart\/form-data; boundary=/);
    expect((await sent().formData()).get('label')).toBe('morphology');
  });

  it.each([
    ['a blob', new Blob([new Uint8Array([1, 2, 3])])],
    ['an array buffer', new Uint8Array([1, 2, 3]).buffer],
    ['a typed array', new Uint8Array([1, 2, 3])],
  ])('sends %s as raw bytes', async (_name, body) => {
    const api = await authApiClient(ROOT);

    await api.put('/things', { body });

    expect([...new Uint8Array(await sent().arrayBuffer())]).toEqual([1, 2, 3]);
  });

  it('has no body when the caller gives none', async () => {
    const api = await authApiClient(ROOT);

    await api.post('/things');

    expect(sent().body).toBeNull();
  });
});

describe('the response that is returned', () => {
  it('decodes text', async () => {
    fetchMock.mockResolvedValue(new Response('a,b', { headers: { 'Content-Type': 'text/csv' } }));
    const api = await authApiClient(ROOT);

    await expect(api.get('/things')).resolves.toBe('a,b');
  });

  it('decodes an octet stream to a blob', async () => {
    fetchMock.mockResolvedValue(
      new Response(new Uint8Array([1, 2]), {
        headers: { 'Content-Type': 'application/octet-stream' },
      })
    );
    const api = await authApiClient(ROOT);

    const data = await api.get<Blob>('/things');

    expect(data).toBeInstanceOf(Blob);
    expect(data.size).toBe(2);
  });

  it('decodes an empty 204 to an empty buffer', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    const api = await authApiClient(ROOT);

    const data = await api.delete<ArrayBuffer>('/things/1');

    expect(data).toBeInstanceOf(ArrayBuffer);
    expect(data.byteLength).toBe(0);
  });

  it.each(['get', 'post'] as const)('is the untouched response for a raw %s', async (name) => {
    const response = json({ ok: true });
    fetchMock.mockResolvedValue(response);
    const api = await authApiClient(ROOT);

    await expect(api[name]('/things', undefined, { asRawResponse: true })).resolves.toBe(response);
    expect(response.bodyUsed).toBe(false);
  });
});

describe('a request that fails', () => {
  it.each([
    ['decoded', false],
    ['raw', true],
  ])('throws the status and the backend error once for a %s response', async (_name, raw) => {
    fetchMock.mockResolvedValue(
      json({ error_code: 'ENTITY_NOT_FOUND', message: 'not found', details: { id: '1' } }, 404)
    );
    const api = await authApiClient(ROOT);

    const error = await api
      .get<never>('/things/1', undefined, { asRawResponse: raw })
      .catch((e) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error.message).toBe('not found');
    expect(error.cause).toEqual({
      code: 'ENTITY_NOT_FOUND',
      message: 'not found',
      details: { id: '1' },
      status: 404,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('reads the reason and the type of a problem+json body', async () => {
    fetchMock.mockResolvedValue(
      json({ type: 'page-locked', detail: 'locked' }, 409, 'application/problem+json')
    );
    const api = await authApiClient(ROOT);

    await expect(api.post('/things')).rejects.toMatchObject({
      message: 'locked',
      cause: { status: 409, detail: 'locked', type: 'page-locked' },
    });
  });

  it('names the url when a 5xx has no JSON, and does not send it again', async () => {
    fetchMock.mockResolvedValue(new Response('<html>', { status: 503 }));
    const api = await authApiClient(ROOT);

    await expect(api.get('/things')).rejects.toMatchObject({
      message: `Error while fetching ${ROOT}/things`,
      cause: { status: 503 },
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('rethrows a network error as it is, and does not send it again', async () => {
    const failure = new TypeError('fetch failed');
    fetchMock.mockRejectedValue(failure);
    const api = await authApiClient(ROOT);

    await expect(api.get('/things')).rejects.toBe(failure);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('rejects with the AbortError of the signal when the caller aborts', async () => {
    fetchMock.mockImplementation(
      ({ signal }) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => reject(signal.reason), { once: true });
        })
    );
    const abort = new AbortController();
    const api = await authApiClient(ROOT);

    const request = api.get('/things', { signal: abort.signal });
    abort.abort();

    await expect(request).rejects.toBe(abort.signal.reason);
    expect(abort.signal.reason).toMatchObject({ name: 'AbortError' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('a get with a cache', () => {
  beforeEach(() => {
    vi.stubGlobal('caches', new FakeCacheStorage());
    vi.useFakeTimers({ toFake: ['Date'], now: 0 });
    fetchMock.mockImplementation(async () => json({ call: fetchMock.mock.calls.length }));
  });

  it('is fetched once while it is fresh and again when it has expired', async () => {
    const api = await authApiClient(ROOT);
    const read = () => api.get('/things/1', undefined, { cache: CACHE });

    await expect(read()).resolves.toEqual({ call: 1 });
    vi.setSystemTime(59_000);
    await expect(read()).resolves.toEqual({ call: 1 });
    vi.setSystemTime(61_000);
    await expect(read()).resolves.toEqual({ call: 2 });
  });

  it('returns a stale entry and refreshes it in the background', async () => {
    const api = await authApiClient(ROOT);
    const cache = { ...CACHE, staleWhileRevalidateSeconds: 600 };
    const read = () => api.get('/things/1', undefined, { cache });

    await read();
    vi.setSystemTime(61_000);
    await expect(read()).resolves.toEqual({ call: 1 });
    await vi.waitFor(() => expect(read()).resolves.toEqual({ call: 2 }));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not keep an error', async () => {
    fetchMock.mockResolvedValueOnce(json({ message: 'down' }, 500));
    const api = await authApiClient(ROOT);
    const read = () => api.get('/things/1', undefined, { cache: CACHE });

    await expect(read()).rejects.toMatchObject({ cause: { status: 500 } });
    await expect(read()).resolves.toEqual({ call: 2 });
  });

  it('is not used for a raw response', async () => {
    const api = await authApiClient(ROOT);
    const read = () => api.get('/things/1', undefined, { cache: CACHE, asRawResponse: true });

    await read();
    await read();

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
