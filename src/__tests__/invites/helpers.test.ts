import { CombinedGraphQLErrors } from '@apollo/client/errors';
import { describe, expect, it, vi } from 'vitest';

import { PayloadError } from '@/api/workspace-manager/errors';
import { getErrorUrl, InviteErrorCodes } from '@/ui/segments/invites/helpers';

vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn() }));

const base = { accessToken: 'at', inviteToken: 'tk' };
const errorcode = (url: string) => Number(new URL(url, 'http://x').searchParams.get('errorcode'));
const payload = (code: string) => new PayloadError([{ code: code as never, message: code }]);

describe('getErrorUrl', () => {
  it('maps payload codes to the dialog cases', () => {
    expect(errorcode(getErrorUrl({ ...base, error: payload('INVITE_EXPIRED') }))).toBe(
      InviteErrorCodes.TOKEN_EXPIRED
    );
    expect(errorcode(getErrorUrl({ ...base, error: payload('INVITE_TOKEN_INVALID') }))).toBe(
      InviteErrorCodes.INVALID_LINK
    );
    expect(errorcode(getErrorUrl({ ...base, error: payload('LAST_ADMIN') }))).toBe(
      InviteErrorCodes.UNKNOWN
    );
  });

  it('maps top-level codes', () => {
    const error = new CombinedGraphQLErrors({
      errors: [{ message: 'no', extensions: { code: 'UNAUTHENTICATED' } }],
    });
    expect(errorcode(getErrorUrl({ ...base, error }))).toBe(InviteErrorCodes.UNAUTHORIZED);
  });

  it('points "already accepted" at the invite target', () => {
    const url = new URL(
      getErrorUrl({
        ...base,
        error: payload('INVITE_NOT_PENDING'),
        invite: {
          __typename: 'Invite',
          uuid: 'i',
          virtualLabUuid: 'lab',
          projectUuid: 'proj',
          status: 'ACCEPTED',
        },
      }),
      'http://x'
    );
    expect(Number(url.searchParams.get('errorcode'))).toBe(
      InviteErrorCodes.INVITE_ALREADY_ACCEPTED
    );
    expect(url.searchParams.get('origin')).toBe('Project');
    expect(url.searchParams.get('lab_id')).toBe('lab');
    expect(url.searchParams.get('project_id')).toBe('proj');
  });

  it('asks to sign in first', () => {
    expect(errorcode(getErrorUrl({ error: null, inviteToken: 'tk' }))).toBe(
      InviteErrorCodes.UNAUTHORIZED
    );
  });
});
