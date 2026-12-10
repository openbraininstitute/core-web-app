import { describe, expect, it } from 'vitest';

import { ApiError } from '@/api/error';
import { ErrorCode } from '@/api/workspace-manager/types/schema';
import { profileFieldErrors } from '@/ui/segments/profile/sections/profile-form/hooks';

describe('profileFieldErrors', () => {
  it('renames server fields to the profile form fields and drops unknown ones', () => {
    const error = new ApiError('failed', {
      code: ErrorCode.BadUserInput,
      message: 'bad',
      status: 422,
      details: [
        { message: 'too long', loc: ['body', 'firstName'] },
        { message: 'bad code', loc: ['body', 'address', 'postalCode'] },
        { message: 'ignored', loc: ['body', 'syncBillingAddress'] },
      ],
    });
    expect(profileFieldErrors(error)).toEqual([
      { name: 'first_name', errors: ['too long'] },
      { name: 'postal_code', errors: ['bad code'] },
    ]);
  });
});
