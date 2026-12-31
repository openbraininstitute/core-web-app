// @vitest-environment node
import { randomUUID } from 'node:crypto';

import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { EntityTypeDict } from '@/api/entitycore/types';
import { GET } from '@/app/api/entity-download/presigned-url/route';

vi.mock('@/auth', () => ({ auth: vi.fn(async () => ({ user: {}, accessToken: 'token' })) }));

const STORAGE_URL = 'https://storage.test/circuit.h5';

function stubStorage() {
  const onClose = vi.fn();
  const copiesKeptByNext: Response[] = [];

  vi.stubGlobal('fetch', async (request: Request) => {
    const body = new ReadableStream({
      start(controller) {
        request.signal.addEventListener('abort', () => {
          onClose();
          controller.error(request.signal.reason);
        });
      },
      cancel: onClose,
    });
    const response = new Response(body, { headers: { 'content-length': '2048' } });
    Object.defineProperty(response, 'url', { value: STORAGE_URL });
    copiesKeptByNext.push(response.clone());
    return response;
  });

  return onClose;
}

describe('GET /api/entity-download/presigned-url', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('answers with the storage url and size, and leaves no storage connection open', async () => {
    const onClose = stubStorage();
    const query = new URLSearchParams({
      entityType: EntityTypeDict.Circuit,
      entityId: randomUUID(),
      virtualLabId: randomUUID(),
      projectId: randomUUID(),
      configAssetId: randomUUID(),
    });

    const response = await GET(
      new NextRequest(`http://localhost/api/entity-download/presigned-url?${query}`)
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ url: STORAGE_URL, size: '2 KB' });
    expect(onClose).toHaveBeenCalled();
  });
});
