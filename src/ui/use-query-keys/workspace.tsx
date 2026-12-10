import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { WorkspaceContext } from '@/types/common';
import type { TActivityValue } from '@/ui/segments/workflows/config';

export const prefix = 'workspace';

export const keyBuilder = {
  /** Matches `notebookSessions` for every compute cell. Use with `invalidateQueries`. */
  projectNotebookSessions: ({ virtualLabId, projectId }: WorkspaceContext) =>
    [`${prefix}/notebook-sessions`, virtualLabId, projectId] as const,
  notebookSessions: ({ virtualLabId, projectId, cloud }: WorkspaceContext & { cloud: string }) =>
    [`${prefix}/notebook-sessions`, virtualLabId, projectId, cloud] as const,
  /** Mutation key for starting or opening a session; shared so only one runs at a time. */
  launchNotebookSession: ({ virtualLabId, projectId }: WorkspaceContext) =>
    [`${prefix}/notebook-session-mutation`, virtualLabId, projectId, 'launch'] as const,
  stopNotebookSession: ({ virtualLabId, projectId }: WorkspaceContext) =>
    [`${prefix}/notebook-session-mutation`, virtualLabId, projectId, 'stop'] as const,
  notebookSessionActivity: ({
    virtualLabId,
    projectId,
    cloud,
    sessionNumber,
  }: WorkspaceContext & { cloud: string; sessionNumber: number }) =>
    [`${prefix}/notebook-session-activity`, virtualLabId, projectId, cloud, sessionNumber] as const,
  activities: ({
    virtualLabId,
    projectId,
    entityType,
    activity,
    selectionType,
    page,
    pageSize,
    authorizedPublic,
  }: WorkspaceContext & {
    page?: number;
    pageSize?: number;
    entityType: TExtendedEntitiesTypeDict;
    selectionType?: TExtendedEntitiesTypeDict;
    activity: TActivityValue;
    authorizedPublic?: boolean;
  }) => [
    `${prefix}/activities`,
    {
      virtualLabId,
      projectId,
      page,
      pageSize,
      selectionType,
      entityType,
      activity,
      authorizedPublic,
    },
  ],
};
