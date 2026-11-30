import type { ForbiddenReason } from '@/features/shared-links/constants';
import type { WorkspaceContext } from '@/types/common';

export type TForbiddenReason = (typeof ForbiddenReason)[keyof typeof ForbiddenReason];

export type TSharedLink = {
  pathname: string;
  search: string;
};

/** What the entity behind a detail-view link allows, as entitycore answered for this user. */
export type TLinkedEntity =
  | { readable: true; isPublic: boolean; projectId: string }
  | { readable: false };

export type TRecentWorkspace = { virtual_lab_id: string; project_id: string } | null;

export type TTargetWorkspace = WorkspaceContext | null;

/** A redirect URL, and the workspace it leads into (null for the 403 and setup pages). */
export type TSharedLinkDestination = { url: string; workspace: TTargetWorkspace };
