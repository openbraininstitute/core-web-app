import { labHeaders, workspaceManagerApi } from '@/api/workspace-manager/utils';

import type {
  TBalance,
  TConfirmEmailVerificationBody,
  TEmailVerificationPayload,
  TInvite,
  TInviteMemberBody,
  TInvitePage,
  TInviteStatus,
  TMemberPage,
  TProjectOrder,
  TProjectPage,
  TRequestEmailVerificationCodeBody,
  TSortDirection,
  TUpdateVirtualLabBody,
  TVerificationState,
  TVirtualLabWithCourse,
} from '@/api/workspace-manager/types/schema';

/** Get one lab with its course, null for a regular lab. 404 when not visible. */
export async function getVirtualLab({ virtualLabId }: { virtualLabId: string }) {
  const api = await workspaceManagerApi();
  return api.get<TVirtualLabWithCourse>('/virtual-lab', {
    headers: { ...labHeaders(virtualLabId) },
  });
}

/** Change name, description, reference email or entity. Omitted fields keep their value. */
export async function updateVirtualLab({
  virtualLabId,
  body,
}: {
  virtualLabId: string;
  body?: TUpdateVirtualLabBody;
}) {
  const api = await workspaceManagerApi();
  return api.patch<TVirtualLabWithCourse>('/virtual-lab', {
    headers: { ...labHeaders(virtualLabId), 'content-type': 'application/json' },
    body,
  });
}

/** Get a lab's credits from accounting. 404 when accounting does not answer in time. */
export async function getVirtualLabBalance({ virtualLabId }: { virtualLabId: string }) {
  const api = await workspaceManagerApi();
  return api.get<TBalance>('/virtual-lab/balance', { headers: { ...labHeaders(virtualLabId) } });
}

/** Get where the verification of the lab's reference email stands, for ?email=. */
export async function getEmailVerification({
  virtualLabId,
  email,
}: {
  virtualLabId: string;
  email: string;
}) {
  const api = await workspaceManagerApi();
  return api.get<TVerificationState>('/virtual-lab/email-verification', {
    headers: { ...labHeaders(virtualLabId) },
    queryParams: { email },
  });
}

/** Confirm the code and mark the reference email verified. Lab admins only. */
export async function confirmEmailVerification({
  virtualLabId,
  body,
}: {
  virtualLabId: string;
  body: TConfirmEmailVerificationBody;
}) {
  const api = await workspaceManagerApi();
  return api.post<TEmailVerificationPayload>('/virtual-lab/email-verification:confirm', {
    headers: { ...labHeaders(virtualLabId), 'content-type': 'application/json' },
    body,
  });
}

/** Email a verification code for the lab's reference email. Lab admins only. */
export async function sendEmailVerificationCode({
  virtualLabId,
  body,
}: {
  virtualLabId: string;
  body: TRequestEmailVerificationCodeBody;
}) {
  const api = await workspaceManagerApi();
  return api.post<TEmailVerificationPayload>('/virtual-lab/email-verification:send', {
    headers: { ...labHeaders(virtualLabId), 'content-type': 'application/json' },
    body,
  });
}

/** List invites to a lab, not its projects, newest first. ?status= defaults to PENDING. */
export async function getVirtualLabInvites({
  virtualLabId,
  status,
  offset,
  limit,
}: {
  virtualLabId: string;
  status?: TInviteStatus | null;
  offset?: number;
  limit?: number;
}) {
  const api = await workspaceManagerApi();
  return api.get<TInvitePage>('/virtual-lab/invite', {
    headers: { ...labHeaders(virtualLabId) },
    queryParams: { status, offset, limit },
  });
}

/** Invite an email address into a lab. Resends the invite if one is pending. */
export async function inviteToVirtualLab({
  virtualLabId,
  body,
}: {
  virtualLabId: string;
  body: TInviteMemberBody;
}) {
  const api = await workspaceManagerApi();
  return api.post<TInvite>('/virtual-lab/invite', {
    headers: { ...labHeaders(virtualLabId), 'content-type': 'application/json' },
    body,
  });
}

/** List the members of a lab with their role, from Keycloak, admins first. */
export async function getVirtualLabMembers({
  virtualLabId,
  offset,
  limit,
}: {
  virtualLabId: string;
  offset?: number;
  limit?: number;
}) {
  const api = await workspaceManagerApi();
  return api.get<TMemberPage>('/virtual-lab/member', {
    headers: { ...labHeaders(virtualLabId) },
    queryParams: { offset, limit },
  });
}

/** List the projects of a lab that the caller can see, newest first. */
export async function getVirtualLabProjects({
  virtualLabId,
  offset,
  limit,
  query,
  orderBy,
  direction,
}: {
  virtualLabId: string;
  offset?: number;
  limit?: number;
  query?: string | null;
  orderBy?: TProjectOrder;
  direction?: TSortDirection;
}) {
  const api = await workspaceManagerApi();
  return api.get<TProjectPage>('/virtual-lab/project', {
    headers: { ...labHeaders(virtualLabId) },
    queryParams: { offset, limit, query, orderBy, direction },
  });
}

/** Tell whether a lab name is free. */
export async function checkVirtualLabName({ name }: { name: string }) {
  const api = await workspaceManagerApi();
  return api.get<boolean>('/virtual-lab:checkName', { queryParams: { name } });
}
