// @vitest-environment node
import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { assetFileUrl, downloadAssetFile } from '@/api/entitycore/queries/assets/file';
import { EntityTypeDict } from '@/api/entitycore/types';
import { GET } from '@/app/api/entity-download/file/route';

vi.mock('@/auth-fetch', () => ({ getSession: async () => ({ accessToken: 'a-token' }) }));

const FILE = {
  entityType: EntityTypeDict.CellMorphology,
  entityId: '0d7a3bd4-7b39-4dcb-8cd6-3b2e0e4b0f0a',
  id: '6c1b1f3e-8b9a-4c51-9d0e-2f8f0f5b7a11',
  ctx: {
    virtualLabId: '1f0c7c1c-54f3-4a3f-9c5b-6f1a2a3b4c5d',
    projectId: '2e1d8d2d-65a4-4b4a-8d6c-7a2b3b4c5d6e',
  },
};
const ENTITYCORE_PATH = `/cell-morphology/${FILE.entityId}/assets/${FILE.id}/download`;
const TEMPORARY_ADDRESS = 'https://files.test/neuron.swc?signature=abc';

function stubFetch(answer: (url: string, init?: RequestInit) => Response) {
  const fetchMock = vi.fn(async (input: string | Request, init?: RequestInit) =>
    answer(typeof input === 'string' ? input : input.url, init)
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const callRoute = (url: string) => GET(new NextRequest(new URL(url, 'http://localhost')));

describe('GET /api/entity-download/file', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends the browser to the temporary address of the file', async () => {
    const fetchMock = stubFetch(
      () => new Response(null, { status: 307, headers: { location: TEMPORARY_ADDRESS } })
    );

    const response = await callRoute(assetFileUrl(FILE));

    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe(TEMPORARY_ADDRESS);
    expect(response.headers.get('cache-control')).toBe('private, no-store');

    const [url, init] = fetchMock.mock.calls[0];
    expect(new URL(url as string).pathname).toContain(ENTITYCORE_PATH);
    expect(init?.redirect).toBe('manual');
    expect(init?.headers).toEqual({
      Authorization: 'Bearer a-token',
      'virtual-lab-id': FILE.ctx.virtualLabId,
      'project-id': FILE.ctx.projectId,
    });
  });

  it.each([
    ['an error', 403, 403],
    ['a file instead of an address', 200, 502],
  ])('sends no content where entitycore gives %s', async (_name, given, status) => {
    const cancel = vi.fn();
    stubFetch(() => new Response(new ReadableStream({ cancel }), { status: given }));

    const response = await callRoute(assetFileUrl(FILE));

    expect(response.status).toBe(status);
    expect(response.body).toBeNull();
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(cancel).toHaveBeenCalled();
  });

  it('refuses ids that are not ids, without asking entitycore', async () => {
    const fetchMock = stubFetch(() => new Response(null));

    expect((await callRoute(assetFileUrl({ ...FILE, id: '../../secret' }))).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('downloadAssetFile', () => {
  afterEach(() => vi.unstubAllGlobals());

  const read = async () => new TextDecoder().decode(await downloadAssetFile(FILE));

  const swc = () => new Response('neuron', { headers: { 'content-type': 'application/swc' } });

  it('reads the file from the address that the page asked for', async () => {
    const fetchMock = stubFetch(swc);

    expect(await read()).toBe('neuron');
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([assetFileUrl(FILE)]);
  });

  it.each([
    ['an error', () => new Response('down', { status: 502 })],
    ['a sign-in page', () => new Response('<html>', { headers: { 'content-type': 'text/html' } })],
    [
      'no answer',
      () => {
        throw new TypeError('Failed to fetch');
      },
    ],
  ])('asks entitycore when that address gives %s', async (_name, failure) => {
    stubFetch((url) => (url.includes(ENTITYCORE_PATH) ? swc() : failure()));

    expect(await read()).toBe('neuron');
  });
});
