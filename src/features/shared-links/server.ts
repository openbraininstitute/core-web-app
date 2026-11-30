import 'server-only';

import { headers } from 'next/headers';

import { getEntity } from '@/api/entitycore/queries/general/entity';
import { tryCatch } from '@/api/utils';
import { getUserRecentWorkspace } from '@/api/virtual-lab-svc/queries/user';
import { config } from '@/config';
import { REQUEST_URL_HEADER } from '@/features/shared-links/constants';
import {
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

/** Destination for a user who cannot enter the workspace of the requested link. */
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

  return resolveSharedLinkDestination({
    link,
    groups,
    recent: recent.data?.data?.recent_workspace.workspace ?? null,
    entity,
  });
}
