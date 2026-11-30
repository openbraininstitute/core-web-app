import { match, P } from 'ts-pattern';

import { config } from '@/config';
import { WorkspaceMainPages } from '@/constants';
import { FORBIDDEN_REASON_PARAM, ForbiddenReason } from '@/features/shared-links/constants';
import { hasWorkspaceAccess, makeRoles } from '@/hooks/use-user-membership';
import { getRouteSegmentsAfterWorkspace } from '@/utils/path';
import { buildWorkspaceSwitchUrl } from '@/utils/workspace-switch-url';

import type { VlmUserGroupsResponse } from '@/api/virtual-lab-svc/queries/types';
import type {
  TForbiddenReason,
  TLinkedEntity,
  TRecentWorkspace,
  TSharedLink,
  TTargetWorkspace,
} from '@/features/shared-links/types';
import type { WorkspaceContext } from '@/types/common';

const LINK_ORIGIN = 'http://shared-link.local';
const DETAIL_VIEW_SEGMENT = 'view';
const ENTITY_VIEW_SECTIONS = new Set<string>([
  WorkspaceMainPages.Data,
  WorkspaceMainPages.Notebooks,
  WorkspaceMainPages.Workflows,
]);

function workspaceRoot({ virtualLabId, projectId }: WorkspaceContext) {
  return `${config.ROOT_ROUTE}/${virtualLabId}/${projectId}`;
}

function toWorkspace(virtualLabId?: string, projectId?: string): TTargetWorkspace {
  return virtualLabId && projectId ? { virtualLabId, projectId } : null;
}

export function forbiddenUrl(reason: TForbiddenReason) {
  return `${config.ROOT_ROUTE}/forbidden?${FORBIDDEN_REASON_PARAM}=${reason}`;
}

/** Parses the proxy's request-url header; only a same-origin workspace path is accepted. */
export function readSharedLink(value: string | null): TSharedLink | null {
  if (!value || !URL.canParse(value, LINK_ORIGIN)) return null;
  const url = new URL(value, LINK_ORIGIN);
  if (url.origin !== LINK_ORIGIN || !url.pathname.startsWith(`${config.ROOT_ROUTE}/`)) return null;
  return { pathname: url.pathname, search: url.search };
}

/** The entitycore id of a `data|notebooks|workflows/view/[type]/[id]` link, or null. */
export function getLinkedEntityId(pathname: string): string | null {
  const [section, view, , id] = getRouteSegmentsAfterWorkspace(pathname, config.ROOT_ROUTE);
  return section && ENTITY_VIEW_SECTIONS.has(section) && view === DETAIL_VIEW_SEGMENT && id
    ? id
    : null;
}

function canEnter(groups: VlmUserGroupsResponse, workspace: WorkspaceContext) {
  return hasWorkspaceAccess(makeRoles(groups, workspace.virtualLabId, workspace.projectId));
}

/** The recent workspace when the user can still enter it, else the first project they belong to. */
export function pickFallbackWorkspace({
  groups,
  recent,
}: {
  groups: VlmUserGroupsResponse;
  recent: TRecentWorkspace;
}): TTargetWorkspace {
  const projectGroups = (groups.data?.groups ?? []).filter((g) => g.group_type === 'project');
  const candidates = [
    toWorkspace(recent?.virtual_lab_id, recent?.project_id),
    ...projectGroups.map((g) => toWorkspace(g.virtual_lab_id, g.project_id)),
  ];
  return (
    candidates.find((ws): ws is WorkspaceContext => ws !== null && canEnter(groups, ws)) ?? null
  );
}

function entityWorkspace(groups: VlmUserGroupsResponse, projectId: string): TTargetWorkspace {
  const group = groups.data?.groups.find((g) => g.project_id === projectId);
  const workspace = toWorkspace(group?.virtual_lab_id, group?.project_id);
  return workspace && canEnter(groups, workspace) ? workspace : null;
}

/** Where a link's non-member goes: the same page in a workspace they can enter, setup, or 403. */
export function resolveSharedLinkDestination({
  link,
  groups,
  recent,
  entity,
}: {
  link: TSharedLink;
  groups: VlmUserGroupsResponse;
  recent: TRecentWorkspace;
  entity: TLinkedEntity | null;
}): string {
  const segments = getRouteSegmentsAfterWorkspace(link.pathname, config.ROOT_ROUTE);
  const samePageIn = (workspace: WorkspaceContext) =>
    `${workspaceRoot(workspace)}/${segments.join('/')}${link.search}`;
  const fallback = pickFallbackWorkspace({ groups, recent });
  const noWorkspace = () =>
    groups.data?.groups.length
      ? forbiddenUrl(ForbiddenReason.Workspace)
      : `${config.ROOT_ROUTE}/sync?redirectUrl=${encodeURIComponent(`${link.pathname}${link.search}`)}`;

  return match(entity)
    .with(P.nullish, () =>
      fallback
        ? buildWorkspaceSwitchUrl({
            pathname: link.pathname,
            searchParams: link.search,
            targetVirtualLabId: fallback.virtualLabId,
            targetProjectId: fallback.projectId,
          })
        : noWorkspace()
    )
    .with({ readable: false }, () => forbiddenUrl(ForbiddenReason.PrivateEntity))
    .with({ isPublic: true }, () => (fallback ? samePageIn(fallback) : noWorkspace()))
    .with({ readable: true, isPublic: false }, ({ projectId }) => {
      const workspace = entityWorkspace(groups, projectId);
      return workspace ? samePageIn(workspace) : forbiddenUrl(ForbiddenReason.PrivateEntity);
    })
    .exhaustive();
}
