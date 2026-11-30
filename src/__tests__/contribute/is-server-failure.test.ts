import { describe, expect, it } from 'vitest';

import { ApiError } from '@/api/error';
import { isServerFailure } from '@/ui/segments/contribute/shared/helpers';

describe('isServerFailure', () => {
  it.each([500, 503, 507])('is true for a %i from the server', (status) => {
    expect(isServerFailure(new ApiError('server failed', { status }))).toBe(true);
  });

  it.each([400, 422])('is false for a %i, which is about the file', (status) => {
    expect(isServerFailure(new ApiError('bad file', { status }))).toBe(false);
  });

  it('is false without a status or for a non-api error', () => {
    expect(isServerFailure(new ApiError('no status'))).toBe(false);
    expect(isServerFailure(new Error('network'))).toBe(false);
    expect(isServerFailure(null)).toBe(false);
  });
});
