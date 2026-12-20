import { beforeEach, describe, expect, it, vi } from 'vitest';

import { deleteEntityWithOutputs } from '@/features/entity-delete/actions';
import { DeleteFailure } from '@/features/entity-delete/types';

const mocks = vi.hoisted(() => ({
  executeDeletePlan: vi.fn(),
  captureException: vi.fn(),
  auth: vi.fn(),
}));

vi.mock('@sentry/nextjs', () => ({ captureException: mocks.captureException }));
vi.mock('@/auth', () => ({ auth: mocks.auth }));
vi.mock('@/features/entity-delete/server', () => ({
  executeDeletePlan: mocks.executeDeletePlan,
}));

const input = {
  extendedType: 'memodel' as const,
  id: '00000000-0000-4000-8000-000000000001',
  virtualLabId: '00000000-0000-4000-8000-0000000000bb',
  projectId: '00000000-0000-4000-8000-0000000000aa',
  confirmedIds: ['00000000-0000-4000-8000-000000000001'],
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth.mockResolvedValue({ user: { id: 'user-1' } });
});

describe('deleteEntityWithOutputs', () => {
  it('answers that the check failed when the server cannot read the linked items', async () => {
    mocks.executeDeletePlan.mockRejectedValue(new Error('entitycore 500'));

    const result = await deleteEntityWithOutputs(input);

    expect(result).toEqual({ ok: false, reason: DeleteFailure.CheckFailed });
    expect(mocks.captureException).toHaveBeenCalledOnce();
  });

  it('answers signed out when the session has expired, without deleting', async () => {
    mocks.auth.mockResolvedValue(null);

    const result = await deleteEntityWithOutputs(input);

    expect(result).toEqual({ ok: false, reason: DeleteFailure.SignedOut });
    expect(mocks.executeDeletePlan).not.toHaveBeenCalled();
  });
});
