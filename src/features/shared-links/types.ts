import type { ForbiddenReason } from '@/features/shared-links/constants';
import type { WorkspaceContext } from '@/types/common';

export type TForbiddenReason = (typeof ForbiddenReason)[keyof typeof ForbiddenReason];

export type TSharedLink = {
  pathname: string;
  search: string;
};

export type TLinkedEntity =
  | { readable: true; isPublic: boolean; projectId: string }
  | { readable: false };

export type TRecentWorkspace = { virtualLabUuid: string; projectUuid: string } | null;

export type TTargetWorkspace = WorkspaceContext | null;

/** A redirect URL, and the workspace it leads into (null for the 403 page). */
export type TSharedLinkDestination = { url: string; workspace: TTargetWorkspace };
