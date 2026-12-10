import { workspaceManagerApi } from '@/api/workspace-manager/utils';

import type {
  TAcceptInviteBody,
  TAcceptInvitePayload,
  TInvite,
} from '@/api/workspace-manager/types/schema';

/** Cancel a pending invite. */
export async function cancelInvite({ inviteId }: { inviteId: string }) {
  const api = await workspaceManagerApi();
  return api.post<TInvite>(`/invite/${inviteId}:cancel`);
}

/** Accept the invite from an emailed link. The caller joins with its role. */
export async function acceptInvite({ body }: { body: TAcceptInviteBody }) {
  const api = await workspaceManagerApi();
  return api.post<TAcceptInvitePayload>('/invite:accept', {
    headers: { 'content-type': 'application/json' },
    body,
  });
}

/** Get the invite an emailed link points at, for the accept page. */
export async function lookupInvite({ token }: { token: string }) {
  const api = await workspaceManagerApi();
  return api.get<TInvite>('/invite:lookup', { queryParams: { token } });
}
