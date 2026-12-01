import { afterEach, expect, test, vi } from 'vitest';

vi.mock('@/auth-fetch', () => ({ getSession: () => Promise.resolve({ accessToken: 'token' }) }));

import { config } from '@/config';
import { planFile, uploadLogFile } from '@/features/logbook/api/log-files';

const PROJECT = { virtualLabId: 'lab', projectId: 'project' };
const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
  vi.unstubAllGlobals();
});

interface ISent {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string;
}

/** The S3 answer to the PUT: an HTTP status, or a dropped connection. */
type TPut = number | 'dropped';

function fakeRequest(sent: ISent[], put: TPut) {
  return class {
    readonly upload: { onprogress: ((event: ProgressEvent) => void) | null } = {
      onprogress: null,
    };
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    onabort: (() => void) | null = null;
    status = 0;
    private method = '';
    private url = '';
    private readonly headers = new Headers();

    open(method: string, url: string): void {
      this.method = method;
      this.url = url;
    }

    setRequestHeader(name: string, value: string): void {
      this.headers.set(name, value);
    }

    send(body: File): void {
      void body.text().then((text) => {
        sent.push({ url: this.url, method: this.method, headers: this.headers, body: text });
        if (put === 'dropped') return this.onerror?.();
        for (const loaded of [body.size / 2, body.size])
          this.upload.onprogress?.(
            new ProgressEvent('progress', { lengthComputable: true, loaded, total: body.size })
          );
        this.status = put;
        this.onload?.();
      });
    }
  };
}

function serve(answer: (path: string) => unknown, put: TPut = 200): ISent[] {
  const sent: ISent[] = [];
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = input instanceof Request ? input : null;
    const url = request?.url ?? input.toString();
    const headers = request?.headers ?? new Headers(init?.headers);
    const method = request?.method ?? init?.method ?? 'GET';
    const body = request ? await request.text() : '';
    sent.push({ url, method, headers, body });
    const { name, sha256 } = JSON.parse(body) as { name: string; sha256: string };
    return Response.json(answer(`${name.replace('.png', '')}.${sha256.slice(0, 12)}.png`));
  }) as typeof fetch;
  vi.stubGlobal('XMLHttpRequest', fakeRequest(sent, put));
  return sent;
}

const failureOf = (promise: Promise<unknown>): Promise<string> =>
  promise.then(
    () => '',
    (error: unknown) => (error instanceof Error ? error.message : 'not an Error')
  );

const target = (path: string) => ({ path, upload: { url: 'https://s3.test/put', headers: {} } });

const file = new File(['rate plot v1'], 'rate.png');
const signed = { 'If-None-Match': '*', 'Content-Length': '12', 'x-amz-checksum-sha256': 'c' };

test('one call names the file; the PUT goes to S3 with the signed headers, no token', async () => {
  const planned = await planFile(file);
  const sent = serve((path) => ({ path, upload: { url: 'https://s3.test/put', headers: signed } }));
  await uploadLogFile({ logId: 'log-1', project: PROJECT, file, planned });
  expect(sent.map((s) => `${s.method} ${s.url}`)).toEqual([
    `POST ${config.LOGBOOK_URL}/v1/research/log-1/upload`,
    'PUT https://s3.test/put',
  ]);
  expect(JSON.parse(sent[0]?.body ?? '')).toEqual({
    name: 'rate.png',
    size: 12,
    sha256: planned.sha256,
  });
  expect(sent[0]?.headers.get('project-id')).toBe('project');
  expect(sent[1]?.body).toBe('rate plot v1');
  expect(sent[1]?.headers.get('authorization')).toBeNull();
  expect(sent[1]?.headers.get('content-length')).toBeNull();
  expect(sent[1]?.headers.get('x-amz-checksum-sha256')).toBe('c');
});

test('the PUT reports how much is sent, from 0 to 1', async () => {
  const planned = await planFile(file);
  serve(target);
  const sent: number[] = [];
  await uploadLogFile({
    logId: 'log-1',
    project: PROJECT,
    file,
    planned,
    onProgress: (part) => sent.push(part),
  });
  expect(sent).toEqual([0.5, 1]);
});

test('saved already (upload null, or 412 from S3) is done; another S3 error throws', async () => {
  const planned = await planFile(file);
  const upload = () => uploadLogFile({ logId: 'log-1', project: PROJECT, file, planned });
  serve((path) => ({ path, upload: null }));
  await upload();
  serve(target, 412);
  await upload();
  serve(target, 500);
  expect(await failureOf(upload())).toContain('HTTP 500');
  serve(target, 'dropped');
  expect(await failureOf(upload())).toContain('connection dropped');
});

test('a name the server picked differently is an error, and nothing is sent to S3', async () => {
  const planned = await planFile(file);
  const sent = serve(() => ({
    path: 'inputs/other',
    upload: { url: 'https://s3.test/put', headers: {} },
  }));
  expect(
    await failureOf(uploadLogFile({ logId: 'log-1', project: PROJECT, file, planned }))
  ).toContain('inputs/other');
  expect(sent.filter((s) => s.method === 'PUT')).toHaveLength(0);
});
