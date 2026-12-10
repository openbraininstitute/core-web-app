import {
  idempotencyHeaders,
  labHeaders,
  projectHeaders,
  workspaceManagerApi,
} from '@/api/workspace-manager/utils';

import type {
  TBalance,
  TChangeMemberRoleBody,
  TCreateProjectBody,
  TInvite,
  TInviteMemberBody,
  TInvitePage,
  TInviteStatus,
  TMember,
  TMemberPage,
  TMoveProjectBudgetBody,
  TMoveProjectBudgetPayload,
  TProject,
  TRemoveMemberPayload,
  TUpdateProjectBody,
  TUsageReportPage,
} from '@/api/workspace-manager/types/schema';
import type { WorkspaceContext } from '@/types/common';

/** Get one project with its virtualLabUuid. 404 when the caller cannot see it. */
export async function getProject({ context }: { context: WorkspaceContext }) {
  const api = await workspaceManagerApi();
  return api.get<TProject>('/project', { headers: { ...projectHeaders(context) } });
}

/** Change name or description. A field left out keeps its value. */
export async function updateProject({
  context,
  body,
}: {
  context: WorkspaceContext;
  body?: TUpdateProjectBody;
}) {
  const api = await workspaceManagerApi();
  return api.patch<TProject>('/project', {
    headers: { ...projectHeaders(context), 'content-type': 'application/json' },
    body,
  });
}

/** Create a project in a lab the caller administers. */
export async function createProject({
  virtualLabId,
  body,
  idempotencyKey,
}: {
  virtualLabId: string;
  body: TCreateProjectBody;
  idempotencyKey: string;
}) {
  const api = await workspaceManagerApi();
  return api.post<TProject>('/project', {
    headers: {
      ...labHeaders(virtualLabId),
      ...idempotencyHeaders(idempotencyKey),
      'content-type': 'application/json',
    },
    body,
  });
}

/** Get a project's credits from accounting. 404 when accounting does not answer in time. */
export async function getProjectBalance({ context }: { context: WorkspaceContext }) {
  const api = await workspaceManagerApi();
  return api.get<TBalance>('/project/balance', { headers: { ...projectHeaders(context) } });
}

/** Move credits from the lab to the project. */
export async function assignProjectBudget({
  context,
  body,
  idempotencyKey,
}: {
  context: WorkspaceContext;
  body: TMoveProjectBudgetBody;
  idempotencyKey: string;
}) {
  const api = await workspaceManagerApi();
  return api.post<TMoveProjectBudgetPayload>('/project/budget:assign', {
    headers: {
      ...projectHeaders(context),
      ...idempotencyHeaders(idempotencyKey),
      'content-type': 'application/json',
    },
    body,
  });
}

/** Move credits from the project back to its lab. */
export async function reverseProjectBudget({
  context,
  body,
  idempotencyKey,
}: {
  context: WorkspaceContext;
  body: TMoveProjectBudgetBody;
  idempotencyKey: string;
}) {
  const api = await workspaceManagerApi();
  return api.post<TMoveProjectBudgetPayload>('/project/budget:reverse', {
    headers: {
      ...projectHeaders(context),
      ...idempotencyHeaders(idempotencyKey),
      'content-type': 'application/json',
    },
    body,
  });
}

/** List invites to a project, newest first. ?status= defaults to PENDING. */
export async function getProjectInvites({
  context,
  status,
  offset,
  limit,
}: {
  context: WorkspaceContext;
  status?: TInviteStatus | null;
  offset?: number;
  limit?: number;
}) {
  const api = await workspaceManagerApi();
  return api.get<TInvitePage>('/project/invite', {
    headers: { ...projectHeaders(context) },
    queryParams: { status, offset, limit },
  });
}

/** Invite an email address into a project. Resends the invite if one is pending. */
export async function inviteToProject({
  context,
  body,
}: {
  context: WorkspaceContext;
  body: TInviteMemberBody;
}) {
  const api = await workspaceManagerApi();
  return api.post<TInvite>('/project/invite', {
    headers: { ...projectHeaders(context), 'content-type': 'application/json' },
    body,
  });
}

/** List the members of a project with their role, from Keycloak, admins first. */
export async function getProjectMembers({
  context,
  offset,
  limit,
}: {
  context: WorkspaceContext;
  offset?: number;
  limit?: number;
}) {
  const api = await workspaceManagerApi();
  return api.get<TMemberPage>('/project/member', {
    headers: { ...projectHeaders(context) },
    queryParams: { offset, limit },
  });
}

/** Remove a member from a project. */
export async function removeProjectMember({
  context,
  userId,
}: {
  context: WorkspaceContext;
  userId: string;
}) {
  const api = await workspaceManagerApi();
  return api.delete<TRemoveMemberPayload>(`/project/member/${userId}`, {
    headers: { ...projectHeaders(context) },
  });
}

/** Set a member's role in a project, ADMIN or MEMBER. */
export async function changeProjectMemberRole({
  context,
  userId,
  body,
}: {
  context: WorkspaceContext;
  userId: string;
  body: TChangeMemberRoleBody;
}) {
  const api = await workspaceManagerApi();
  return api.patch<TMember>(`/project/member/${userId}`, {
    headers: { ...projectHeaders(context), 'content-type': 'application/json' },
    body,
  });
}

/** List job reports from accounting. The offset must be a multiple of the limit. */
export async function getProjectUsageReports({
  context,
  offset,
  limit,
}: {
  context: WorkspaceContext;
  offset?: number;
  limit?: number;
}) {
  const api = await workspaceManagerApi();
  return api.get<TUsageReportPage>('/project/usage-report', {
    headers: { ...projectHeaders(context) },
    queryParams: { offset, limit },
  });
}

/** Tell whether a project name is free in a lab the caller belongs to. */
export async function checkProjectName({
  virtualLabId,
  name,
}: {
  virtualLabId: string;
  name: string;
}) {
  const api = await workspaceManagerApi();
  return api.get<boolean>('/project:checkName', {
    headers: { ...labHeaders(virtualLabId) },
    queryParams: { name },
  });
}
