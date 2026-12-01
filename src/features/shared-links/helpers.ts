import { uniqBy } from 'es-toolkit';
import { match, P } from 'ts-pattern';

import { isForbiddenOrNotFound } from '@/api/error';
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

/** Whether the workspace layout sends the user elsewhere: a 403/404 project, or one they are not in. */
export function shouldRehome({
  workspace,
  groups,
  hasProject,
  projectError,
}: {
  workspace: WorkspaceContext;
  groups: VlmUserGroupsResponse;
  hasProject: boolean;
  projectError: unknown;
}): boolean {
  // a user with no groups (a new user) keeps the /sync flow and its setup wizard
  if (!groups.data?.groups.length) return false;
  if (!hasProject) return isForbiddenOrNotFound(projectError);
  const roles = makeRoles(groups, workspace.virtualLabId, workspace.projectId);
  return !hasWorkspaceAccess(roles) && !roles.isProjectWaitlisted;
}

function isSameWorkspace(a: WorkspaceContext, b: WorkspaceContext) {
  return a.virtualLabId === b.virtualLabId && a.projectId === b.projectId;
}

/** Workspaces to fall back to, best first: the recent one, then each project the user can enter. */
export function listFallbackWorkspaces({
  groups,
  recent,
  exclude,
}: {
  groups: VlmUserGroupsResponse;
  recent: TRecentWorkspace;
  exclude: WorkspaceContext;
}): WorkspaceContext[] {
  const projectGroups = (groups.data?.groups ?? []).filter((g) => g.group_type === 'project');
  const candidates = [
    toWorkspace(recent?.virtual_lab_id, recent?.project_id),
    ...projectGroups.map((g) => toWorkspace(g.virtual_lab_id, g.project_id)),
  ].filter(
    (ws): ws is WorkspaceContext =>
      ws !== null && !isSameWorkspace(ws, exclude) && canEnter(groups, ws)
  );
  return uniqBy(candidates, (ws) => `${ws.virtualLabId}/${ws.projectId}`);
}

/** Whether the destination lands in a fallback workspace: any page that is not a private entity. */
export function needsFallback(entity: TLinkedEntity | null): boolean {
  return entity === null || (entity.readable && entity.isPublic);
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
  fallback,
  entity,
  exclude,
}: {
  link: TSharedLink;
  groups: VlmUserGroupsResponse;
  fallback: TTargetWorkspace;
  entity: TLinkedEntity | null;
  exclude: WorkspaceContext;
}): TSharedLinkDestination {
  const segments = getRouteSegmentsAfterWorkspace(link.pathname, config.ROOT_ROUTE);
  const samePageIn = (workspace: WorkspaceContext) => ({
    url: `${workspaceRoot(workspace)}/${segments.join('/')}${link.search}`,
    workspace,
  });
  const outside = (reason: TForbiddenReason) => ({ url: forbiddenUrl(reason), workspace: null });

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
        : outside(ForbiddenReason.Workspace)
    )
    .with({ readable: false }, () => outside(ForbiddenReason.PrivateEntity))
    .with({ isPublic: true }, () =>
      fallback ? samePageIn(fallback) : outside(ForbiddenReason.Workspace)
    )
    .with({ readable: true, isPublic: false }, ({ projectId }) => {
      const workspace = entityWorkspace(groups, projectId, exclude);
      return workspace ? samePageIn(workspace) : outside(ForbiddenReason.PrivateEntity);
    })
    .exhaustive();
}
