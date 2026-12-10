import { captureException } from '@sentry/nextjs';

import { PayloadError, toApiError } from '@/api/workspace-manager/errors';
import { config } from '@/config';

import type { TInvitePageQuery } from '@/api/workspace-manager/gql/graphql';
import type { TWorkspaceCache } from '@/api/workspace-manager/types';

const errorPath = '/';

export enum InviteErrorCodes {
  UNAUTHORIZED = 1,
  INVALID_LINK = 2,
  TOKEN_EXPIRED = 3,
  INVITE_ALREADY_ACCEPTED = 4,
  UNKNOWN = 5,
  DATA_CONFLICT = 6,
}

export type TInvitationInvite = NonNullable<TInvitePageQuery['inviteByToken']>;

export function evictAfterAccept(cache: TWorkspaceCache, invite: TInvitationInvite) {
  cache.evict({ id: cache.identify({ __typename: 'Viewer' }), fieldName: 'memberships' });
  cache.evict({ id: cache.identify({ __typename: 'Viewer' }), fieldName: 'projects' });
  cache.evict({ id: 'ROOT_QUERY', fieldName: 'virtualLabs' });
  cache.evict({ id: 'ROOT_QUERY', fieldName: 'virtualLab' });
  cache.evict({ id: 'ROOT_QUERY', fieldName: 'project' });
  cache.evict({ id: cache.identify({ __typename: 'VirtualLab', uuid: invite.virtualLabUuid }) });
  if (invite.projectUuid) {
    cache.evict({ id: cache.identify({ __typename: 'Project', uuid: invite.projectUuid }) });
  }
  cache.gc();
}

const PAGE_ERROR: Partial<Record<string, InviteErrorCodes>> = {
  UNAUTHENTICATED: InviteErrorCodes.UNAUTHORIZED,
  FORBIDDEN: InviteErrorCodes.UNAUTHORIZED,
  BAD_USER_INPUT: InviteErrorCodes.INVALID_LINK,
  NOT_FOUND: InviteErrorCodes.INVALID_LINK,
  INVITE_TOKEN_INVALID: InviteErrorCodes.INVALID_LINK,
  INVITE_NOT_FOUND: InviteErrorCodes.INVALID_LINK,
  INVITE_EXPIRED: InviteErrorCodes.TOKEN_EXPIRED,
  INVITE_NOT_PENDING: InviteErrorCodes.INVITE_ALREADY_ACCEPTED,
  CONFLICT: InviteErrorCodes.DATA_CONFLICT,
};

function inviteTarget(invite?: TInvitationInvite | null): string {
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
  invite?: TInvitationInvite | null;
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

  const code = error instanceof PayloadError ? error.code : toApiError(error).code;
  const extraQueryParams =
    config.DEPLOYMENT_ENV !== 'production'
      ? `&original_code=${code}&description=${encodeURIComponent(error instanceof Error ? error.message : '')}`
      : '';
  captureException(new Error('User invite could not be accepted'), {
    extra: { code, invite: inviteToken },
  });

  const pageError = PAGE_ERROR[code] ?? InviteErrorCodes.UNKNOWN;
  const target = pageError === InviteErrorCodes.INVITE_ALREADY_ACCEPTED ? inviteTarget(invite) : '';
  return `${errorPath}?errorcode=${pageError}${target}${extraQueryParams}`;
};
