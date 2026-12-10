import { describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/api/error';
import { ErrorCode } from '@/api/workspace-manager/types/schema';
import { getErrorUrl, InviteErrorCodes } from '@/ui/segments/invites/helpers';

import type { TInvite } from '@/api/workspace-manager/types/schema';

vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn() }));

const problem = (code: string) => new ApiError('x', { status: 422, code, message: 'detail' });
const base = { accessToken: 'token', inviteToken: 'invite-token' };
const errorcode = (url: string) => new URL(url, 'http://x').searchParams.get('errorcode');

describe('getErrorUrl', () => {
  it.each([
    [ErrorCode.InviteExpired, InviteErrorCodes.TOKEN_EXPIRED],
    [ErrorCode.InviteTokenInvalid, InviteErrorCodes.INVALID_LINK],
    [ErrorCode.Forbidden, InviteErrorCodes.UNAUTHORIZED],
    [ErrorCode.Conflict, InviteErrorCodes.DATA_CONFLICT],
    [ErrorCode.ServiceBusy, InviteErrorCodes.UNKNOWN],
  ])('maps %s to page error %s', (code, expected) => {
    expect(errorcode(getErrorUrl({ ...base, error: problem(code) }))).toBe(`${expected}`);
  });

  it('points an already accepted invite at its project', () => {
    const invite = { virtualLabUuid: 'lab', projectUuid: 'proj' } as TInvite;
    const url = new URL(
      getErrorUrl({ ...base, error: problem(ErrorCode.InviteNotPending), invite }),
      'http://x'
    );
    expect(url.searchParams.get('errorcode')).toBe(`${InviteErrorCodes.INVITE_ALREADY_ACCEPTED}`);
    expect(url.searchParams.get('lab_id')).toBe('lab');
    expect(url.searchParams.get('project_id')).toBe('proj');
  });

  it('asks to sign in without a session', () => {
    expect(errorcode(getErrorUrl({ ...base, accessToken: undefined, error: null }))).toBe(
      `${InviteErrorCodes.UNAUTHORIZED}`
    );
  });
});
