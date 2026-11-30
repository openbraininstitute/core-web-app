import 'server-only';

import { headers } from 'next/headers';

import { getEntity } from '@/api/entitycore/queries/general/entity';
import { tryCatch } from '@/api/utils';
import { getProject } from '@/api/virtual-lab-svc/queries/project';
import { getUserRecentWorkspace } from '@/api/virtual-lab-svc/queries/user';
import { config } from '@/config';
import { ForbiddenReason, REQUEST_URL_HEADER } from '@/features/shared-links/constants';
import {
  forbiddenUrl,
  getLinkedEntityId,
  readSharedLink,
  resolveSharedLinkDestination,
} from '@/features/shared-links/helpers';

import type { VlmUserGroupsResponse } from '@/api/virtual-lab-svc/queries/types';
import type { TLinkedEntity } from '@/features/shared-links/types';
import type { WorkspaceContext } from '@/types/common';

async function readLinkedEntity(id: string | null): Promise<TLinkedEntity | null> {
  if (!id) return null;
  // a 403/404 here is the expected answer for a private entity, not an error to report
  return getEntity({ id }).then(
    (e): TLinkedEntity => ({
      readable: true,
      isPublic: e.authorized_public,
      projectId: e.authorized_project_id,
    }),
    (): TLinkedEntity => ({ readable: false })
  );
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

  const destination = resolveSharedLinkDestination({
    link,
    groups,
    recent: recent.data?.data?.recent_workspace.workspace ?? null,
    entity,
    exclude: workspace,
  });
  if (!destination.workspace) return destination.url;

  // a stale recent workspace or group can name a deleted project; landing there would redirect again
  const exists = await getProject(destination.workspace).then(
    () => true,
    () => false
  );
  return exists ? destination.url : forbiddenUrl(ForbiddenReason.Workspace);
}
