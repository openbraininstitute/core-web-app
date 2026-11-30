import { describe, expect, it } from 'vitest';

import { ApiError } from '@/api/error';
import { isInvalidFileError } from '@/ui/segments/contribute/shared/helpers';

describe('isInvalidFileError', () => {
  it.each([400, 422])('is true for a %i, which is about the file', (status) => {
    expect(isInvalidFileError(new ApiError('bad file', { status }))).toBe(true);
  });

  it.each([401, 403, 429, 500, 502, 503, 504, 507])(
    'is false for a %i, which says nothing about the file',
    (status) => {
      expect(isInvalidFileError(new ApiError('server failed', { status }))).toBe(false);
    }
  );

  it('is false without a status, for a network error, or for nothing', () => {
    expect(isInvalidFileError(new ApiError('no status'))).toBe(false);
    expect(isInvalidFileError(new Error('network'))).toBe(false);
    expect(isInvalidFileError(null)).toBe(false);
  });
});
