import { match, P } from 'ts-pattern';

import { config } from '@/config';
import { WorkspaceMainPages } from '@/constants';
import { FORBIDDEN_REASON_PARAM, ForbiddenReason } from '@/features/shared-links/constants';
import { hasWorkspaceAccess, makeRoles } from '@/hooks/use-user-membership';
import { getRouteSegmentsAfterWorkspace, parseInternalUrl } from '@/utils/path';
import { buildWorkspaceSwitchUrl } from '@/utils/workspace-switch-url';

import type { VlmUserGroupsResponse } from '@/api/virtual-lab-svc/queries/types';
import type {
  TForbiddenReason,
  TLinkedEntity,
  TRecentWorkspace,
  TSharedLink,
  TSharedLinkDestination,
  TTargetWorkspace,
} from '@/features/shared-links/types';
import type { WorkspaceContext } from '@/types/common';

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
  const url = parseInternalUrl(value);
  if (!url?.pathname.startsWith(`${config.ROOT_ROUTE}/`)) return null;
  return { pathname: url.pathname, search: url.search };
}

/** The entitycore id of a `data|notebooks|workflows/view/[type]/[id]` or `logbook/[logId]` link. */
export function getLinkedEntityId(pathname: string): string | null {
  const segments = getRouteSegmentsAfterWorkspace(pathname, config.ROOT_ROUTE);
  if (segments[0] === WorkspaceMainPages.Logbook) return segments[1] ?? null;
  const [section, view, , id] = segments;
  return section && ENTITY_VIEW_SECTIONS.has(section) && view === DETAIL_VIEW_SEGMENT && id
    ? id
    : null;
}

function canEnter(groups: VlmUserGroupsResponse, workspace: WorkspaceContext) {
  return hasWorkspaceAccess(makeRoles(groups, workspace.virtualLabId, workspace.projectId));
}

function isSameWorkspace(a: WorkspaceContext, b: WorkspaceContext) {
  return a.virtualLabId === b.virtualLabId && a.projectId === b.projectId;
}

/** The recent workspace when the user can still enter it, else the first project they belong to. */
export function pickFallbackWorkspace({
  groups,
  recent,
  exclude,
}: {
  groups: VlmUserGroupsResponse;
  recent: TRecentWorkspace;
  exclude: WorkspaceContext;
}): TTargetWorkspace {
  const projectGroups = (groups.data?.groups ?? []).filter((g) => g.group_type === 'project');
  const candidates = [
    toWorkspace(recent?.virtual_lab_id, recent?.project_id),
    ...projectGroups.map((g) => toWorkspace(g.virtual_lab_id, g.project_id)),
  ];
  return (
    candidates.find(
      (ws): ws is WorkspaceContext =>
        ws !== null && !isSameWorkspace(ws, exclude) && canEnter(groups, ws)
    ) ?? null
  );
}

function entityWorkspace(
  groups: VlmUserGroupsResponse,
  projectId: string,
  exclude: WorkspaceContext
): TTargetWorkspace {
  const group = groups.data?.groups.find((g) => g.project_id === projectId);
  const workspace = toWorkspace(group?.virtual_lab_id, group?.project_id);
  return workspace && !isSameWorkspace(workspace, exclude) && canEnter(groups, workspace)
    ? workspace
    : null;
}

/** Redirect for a user who cannot open the link's workspace, with the workspace it leads into. */
export function resolveSharedLinkDestination({
  link,
  groups,
  recent,
  entity,
  exclude,
}: {
  link: TSharedLink;
  groups: VlmUserGroupsResponse;
  recent: TRecentWorkspace;
  entity: TLinkedEntity | null;
  exclude: WorkspaceContext;
}): TSharedLinkDestination {
  const segments = getRouteSegmentsAfterWorkspace(link.pathname, config.ROOT_ROUTE);
  const samePageIn = (workspace: WorkspaceContext) => ({
    url: `${workspaceRoot(workspace)}/${segments.join('/')}${link.search}`,
    workspace,
  });
  const outside = (url: string) => ({ url, workspace: null });
  const fallback = pickFallbackWorkspace({ groups, recent, exclude });
  const noWorkspace = () =>
    outside(
      groups.data?.groups.length
        ? forbiddenUrl(ForbiddenReason.Workspace)
        : `${config.ROOT_ROUTE}/sync?redirectUrl=${encodeURIComponent(`${link.pathname}${link.search}`)}`
    );

  return match(entity)
    .with(P.nullish, () =>
      fallback
        ? {
            url: buildWorkspaceSwitchUrl({
              pathname: link.pathname,
              searchParams: link.search,
              targetVirtualLabId: fallback.virtualLabId,
              targetProjectId: fallback.projectId,
            }),
            workspace: fallback,
          }
        : noWorkspace()
    )
    .with({ readable: false }, () => outside(forbiddenUrl(ForbiddenReason.PrivateEntity)))
    .with({ isPublic: true }, () => (fallback ? samePageIn(fallback) : noWorkspace()))
    .with({ readable: true, isPublic: false }, ({ projectId }) => {
      const workspace = entityWorkspace(groups, projectId, exclude);
      return workspace
        ? samePageIn(workspace)
        : outside(forbiddenUrl(ForbiddenReason.PrivateEntity));
    })
    .exhaustive();
}
