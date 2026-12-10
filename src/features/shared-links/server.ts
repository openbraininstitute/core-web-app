import 'server-only';

import { headers } from 'next/headers';

import { getEntity } from '@/api/entitycore/queries/general/entity';
import { isForbiddenOrNotFound } from '@/api/error';
import { tryCatch } from '@/api/utils';
import {
  SharedLinkProjectDocument,
  SharedLinkRecentWorkspaceDocument,
} from '@/api/workspace-manager/gql/graphql';
import { query } from '@/api/workspace-manager/server';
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

import type { TViewerMembershipsFragment } from '@/api/workspace-manager/gql/graphql';
import type { TLinkedEntity } from '@/features/shared-links/types';
import type { WorkspaceContext } from '@/types/common';

const MAX_FALLBACK_CHECKS = 3;

async function readLinkedEntity(id: string | null): Promise<TLinkedEntity | null> {
  if (!id) return null;
  try {
    const e = await getEntity({ id });
    return { readable: true, isPublic: e.authorized_public, projectId: e.authorized_project_id };
  } catch (error) {
    return isForbiddenOrNotFound(error) ? { readable: false } : null;
  }
}

function workspaceExists(workspace: WorkspaceContext) {
  return query({
    query: SharedLinkProjectDocument,
    variables: { projectUuid: workspace.projectId },
  }).then(
    ({ data }) => data?.project?.virtualLabUuid === workspace.virtualLabId,
    () => false
  );
}

async function firstExistingWorkspace(candidates: WorkspaceContext[]) {
  for (const workspace of candidates.slice(0, MAX_FALLBACK_CHECKS)) {
    if (await workspaceExists(workspace)) return workspace;
  }
  return null;
}

/** Redirect for a user who cannot open the requested workspace: no access, or no such project. */
export async function resolveSharedLinkRedirect({
  workspace,
  memberships,
}: {
  workspace: WorkspaceContext;
  memberships: TViewerMembershipsFragment;
}) {
  const link = readSharedLink((await headers()).get(REQUEST_URL_HEADER)) ?? {
    pathname: `${config.ROOT_ROUTE}/${workspace.virtualLabId}/${workspace.projectId}`,
    search: '',
  };

  const [recent, entity] = await Promise.all([
    tryCatch(query({ query: SharedLinkRecentWorkspaceDocument })),
    readLinkedEntity(getLinkedEntityId(link.pathname)),
  ]);

  const fallback = needsFallback(entity)
    ? await firstExistingWorkspace(
        listFallbackWorkspaces({
          memberships,
          recent: recent.data?.data?.viewer.recentWorkspace ?? null,
          exclude: workspace,
        })
      )
    : null;

  const destination = resolveSharedLinkDestination({
    link,
    memberships,
    fallback,
    entity,
    exclude: workspace,
  });
  const isEntityProject = !needsFallback(entity);
  if (!destination.workspace || !isEntityProject) return destination.url;
  return (await workspaceExists(destination.workspace))
    ? destination.url
    : forbiddenUrl(ForbiddenReason.PrivateEntity);
}
