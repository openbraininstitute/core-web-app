import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import ApiError from '@/api/error';
import { GET } from '@/app/api/entity-delete/plan/route';

const mocks = vi.hoisted(() => ({ auth: vi.fn(), resolveDeletePlan: vi.fn() }));

vi.mock('@/auth', () => ({ auth: mocks.auth }));
vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn() }));
vi.mock('@/features/entity-delete/server', () => ({
  resolveDeletePlan: mocks.resolveDeletePlan,
}));

const query = new URLSearchParams({
  extendedType: 'memodel',
  id: '00000000-0000-4000-8000-000000000001',
  virtualLabId: '00000000-0000-4000-8000-000000000002',
  projectId: '00000000-0000-4000-8000-000000000003',
});
const requestOf = (search: string) =>
  new NextRequest(`http://localhost/api/entity-delete/plan?${search}`);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth.mockResolvedValue({ user: { id: 'user-1' } });
  mocks.resolveDeletePlan.mockResolvedValue({ ok: false, reason: 'not-found' });
});

describe('GET /api/entity-delete/plan', () => {
  it('answers 401 without a session', async () => {
    mocks.auth.mockResolvedValue(null);

    expect((await GET(requestOf(query.toString()))).status).toBe(401);
    expect(mocks.resolveDeletePlan).not.toHaveBeenCalled();
  });

  it('answers 400 for a query it cannot read', async () => {
    expect((await GET(requestOf('extendedType=memodel&id=nope'))).status).toBe(400);
    expect(mocks.resolveDeletePlan).not.toHaveBeenCalled();
  });

  it('answers 401 when entitycore no longer accepts the login', async () => {
    mocks.resolveDeletePlan.mockRejectedValue(new ApiError('expired', { status: 401 }));

    expect((await GET(requestOf(query.toString()))).status).toBe(401);
  });

  it('answers 500 when reading what would be deleted fails', async () => {
    mocks.resolveDeletePlan.mockRejectedValue(new ApiError('unavailable', { status: 503 }));

    expect((await GET(requestOf(query.toString()))).status).toBe(500);
  });

  it('answers the plan for a valid query', async () => {
    const response = await GET(requestOf(query.toString()));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: false, reason: 'not-found' });
  });
});
