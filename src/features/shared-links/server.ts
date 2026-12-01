import 'server-only';

import { headers } from 'next/headers';

import { getEntity } from '@/api/entitycore/queries/general/entity';
import { isForbiddenOrNotFound } from '@/api/error';
import { tryCatch } from '@/api/utils';
import { getProject } from '@/api/virtual-lab-svc/queries/project';
import { getUserRecentWorkspace } from '@/api/virtual-lab-svc/queries/user';
import { config } from '@/config';
import { ForbiddenReason, REQUEST_URL_HEADER } from '@/features/shared-links/constants';
import {
  forbiddenUrl,
  getLinkedEntityId,
  listFallbackWorkspaces,
  needsFallback,
  readSharedLink,
  resolveSharedLinkDestination,
} from '@/features/shared-links/helpers';

import type { VlmUserGroupsResponse } from '@/api/virtual-lab-svc/queries/types';
import type { TLinkedEntity } from '@/features/shared-links/types';
import type { WorkspaceContext } from '@/types/common';

const MAX_FALLBACK_CHECKS = 3;

async function readLinkedEntity(id: string | null): Promise<TLinkedEntity | null> {
  if (!id) return null;
  try {
    const e = await getEntity({ id });
    return { readable: true, isPublic: e.authorized_public, projectId: e.authorized_project_id };
  } catch (error) {
    // only a 403/404 means private or gone; on any other failure the page rules still apply
    return isForbiddenOrNotFound(error) ? { readable: false } : null;
  }
}

function workspaceExists(workspace: WorkspaceContext) {
  return getProject(workspace).then(
    () => true,
    () => false
  );
}

// one at a time: the usual case (the first workspace exists) costs one request
// ponytail: at most MAX_FALLBACK_CHECKS; more stale entries than that end on the 403
async function firstExistingWorkspace(candidates: WorkspaceContext[]) {
  for (const workspace of candidates.slice(0, MAX_FALLBACK_CHECKS)) {
    if (await workspaceExists(workspace)) return workspace;
  }
  return null;
}

/** Redirect for a user who cannot open the requested workspace: no access, or no such project. */
export async function resolveSharedLinkRedirect({
  workspace,
  groups,
}: {
  workspace: WorkspaceContext;
  groups: VlmUserGroupsResponse;
}) {
  const link = readSharedLink((await headers()).get(REQUEST_URL_HEADER)) ?? {
    pathname: `${config.ROOT_ROUTE}/${workspace.virtualLabId}/${workspace.projectId}`,
    search: '',
  };

  // independent reads: one round trip instead of two
  const [recent, entity] = await Promise.all([
    tryCatch(getUserRecentWorkspace()),
    readLinkedEntity(getLinkedEntityId(link.pathname)),
  ]);

  const fallback = needsFallback(entity)
    ? await firstExistingWorkspace(
        listFallbackWorkspaces({
          groups,
          recent: recent.data?.data?.recent_workspace.workspace ?? null,
          exclude: workspace,
        })
      )
    : null;

  const destination = resolveSharedLinkDestination({
    link,
    groups,
    fallback,
    entity,
    exclude: workspace,
  });
  if (!destination.workspace || destination.workspace === fallback) return destination.url;

  // the private entity's project: a stale group can name a deleted project
  return (await workspaceExists(destination.workspace))
    ? destination.url
    : forbiddenUrl(ForbiddenReason.PrivateEntity);
}
