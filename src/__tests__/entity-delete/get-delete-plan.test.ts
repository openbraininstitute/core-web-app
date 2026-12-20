import { afterEach, describe, expect, it, vi } from 'vitest';

import { getDeletePlan } from '@/api/entity-delete';
import { DeleteFailure } from '@/features/entity-delete/types';

const input = {
  extendedType: 'memodel',
  id: 'entity-1',
  virtualLabId: 'vl-1',
  projectId: 'project-1',
} as const;

const answer = (status: number, body: unknown) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify(body), { status }))
  );

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('getDeletePlan', () => {
  it('reports an expired login as signed out', async () => {
    answer(401, 'Unauthorized');

    expect(await getDeletePlan(input)).toEqual({ ok: false, reason: DeleteFailure.SignedOut });
  });

  it("throws the route's message for any other failure", async () => {
    answer(500, { error: 'Could not check what would be deleted' });

    await expect(getDeletePlan(input)).rejects.toThrow('Could not check what would be deleted');
  });
});
