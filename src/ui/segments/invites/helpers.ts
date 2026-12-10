import { captureException } from '@sentry/nextjs';

import { errorMessage, problemCode } from '@/api/workspace-manager/errors';
import { ErrorCode } from '@/api/workspace-manager/types/schema';
import { config } from '@/config';

import type { TErrorCode, TInvite } from '@/api/workspace-manager/types/schema';

const errorPath = '/';

export const InviteErrorCodes = {
  UNAUTHORIZED: 1,
  INVALID_LINK: 2,
  TOKEN_EXPIRED: 3,
  INVITE_ALREADY_ACCEPTED: 4,
  UNKNOWN: 5,
  DATA_CONFLICT: 6,
} as const;
export type TInviteErrorCode = (typeof InviteErrorCodes)[keyof typeof InviteErrorCodes];

const PAGE_ERROR: Partial<Record<TErrorCode, TInviteErrorCode>> = {
  [ErrorCode.Unauthenticated]: InviteErrorCodes.UNAUTHORIZED,
  [ErrorCode.Forbidden]: InviteErrorCodes.UNAUTHORIZED,
  [ErrorCode.NotFound]: InviteErrorCodes.INVALID_LINK,
  [ErrorCode.InviteTokenInvalid]: InviteErrorCodes.INVALID_LINK,
  [ErrorCode.InviteNotFound]: InviteErrorCodes.INVALID_LINK,
  [ErrorCode.InviteExpired]: InviteErrorCodes.TOKEN_EXPIRED,
  [ErrorCode.InviteNotPending]: InviteErrorCodes.INVITE_ALREADY_ACCEPTED,
  [ErrorCode.Conflict]: InviteErrorCodes.DATA_CONFLICT,
};

function inviteTarget(invite?: TInvite | null): string {
  if (!invite) return '';
  const origin = invite.projectUuid ? 'Project' : 'Lab';
  const project = invite.projectUuid ? `&project_id=${invite.projectUuid}` : '';
  return `&origin=${origin}&lab_id=${invite.virtualLabUuid}${project}`;
}

export const getErrorUrl = ({
  error,
  accessToken,
  inviteToken,
  invite,
}: {
  error: unknown;
  accessToken?: string;
  inviteToken?: string | null;
  invite?: TInvite | null;
}): string => {
  if (!accessToken) {
    return `${errorPath}?errorcode=${InviteErrorCodes.UNAUTHORIZED}`;
  }
  if (!inviteToken) {
    return `${errorPath}?errorcode=${InviteErrorCodes.INVALID_LINK}`;
  }
  if (!error) {
    return `${errorPath}?errorcode=${InviteErrorCodes.UNKNOWN}`;
  }

  const code = problemCode(error);
  const extraQueryParams =
    config.DEPLOYMENT_ENV !== 'production'
      ? `&original_code=${code}&description=${encodeURIComponent(errorMessage(error, ''))}`
      : '';
  captureException(new Error('User invite could not be accepted'), {
    extra: { code, invite: inviteToken },
  });

  const pageError = (code && PAGE_ERROR[code]) ?? InviteErrorCodes.UNKNOWN;
  const target = pageError === InviteErrorCodes.INVITE_ALREADY_ACCEPTED ? inviteTarget(invite) : '';
  return `${errorPath}?errorcode=${pageError}${target}${extraQueryParams}`;
};
