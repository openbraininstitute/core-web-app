import {
  Role,
  ViewerMembershipsDocument,
  WorkspaceMembershipDocument,
} from '@/api/workspace-manager/gql/graphql';
import { useWorkspaceQuery, useWorkspaceSuspenseQuery } from '@/api/workspace-manager/hooks';

import type { TViewerMembershipsFragment } from '@/api/workspace-manager/gql/graphql';

export type TWorkspaceRoles = {
  isVirtualLabMember: boolean;
  isVirtualLabAdmin: boolean;
  isProjectMember: boolean;
  isProjectAdmin: boolean;
  isProjectWaitlisted: boolean;
};

export function makeRoles(
  memberships: TViewerMembershipsFragment | null | undefined,
  virtualLabId: string | undefined,
  projectId: string | undefined
): TWorkspaceRoles {
  const data = memberships;
  const lab = data?.virtualLabs.find((m) => m.virtualLabUuid === virtualLabId);
  const project = data?.projects.find((m) => m.projectUuid === projectId);
  const isProjectWaitlisted = project?.role === Role.Waitlisted;
  return {
    isVirtualLabMember: !!lab,
    isVirtualLabAdmin: lab?.role === Role.Admin,
    isProjectMember: !!project && !isProjectWaitlisted,
    isProjectAdmin: project?.role === Role.Admin,
    isProjectWaitlisted,
  };
}

export function hasWorkspaceAccess(roles: TWorkspaceRoles) {
  return (
    roles.isVirtualLabMember ||
    roles.isVirtualLabAdmin ||
    roles.isProjectMember ||
    roles.isProjectAdmin
  );
}

type Props = {
  virtualLabId?: string;
  projectId?: string;
};

export function useWorkspaceMembership({ virtualLabId, projectId }: Props) {
  const { data, loading } = useWorkspaceQuery(WorkspaceMembershipDocument, {
    variables: {
      virtualLabUuid: virtualLabId ?? '',
      projectUuid: projectId ?? '',
      withProject: !!projectId,
    },
    skip: !virtualLabId,
  });

  const lab = data?.virtualLab;
  const labRole = lab?.viewerRole;
  const projectRole = data?.project?.viewerRole;
  const isProjectWaitlisted = projectRole === Role.Waitlisted;

  return {
    isLoading: loading,
    course: lab?.course ?? null,
    virtualLabOwnerId: lab?.ownerId,
    viewerId: data?.viewer.uuid,
    isVirtualLabMember: !!labRole,
    isVirtualLabAdmin: labRole === Role.Admin,
    isVirtualLabOwner: !!lab && lab.ownerId === data?.viewer.uuid,
    isProjectMember: !!projectRole && !isProjectWaitlisted,
    isProjectAdmin: projectRole === Role.Admin,
    isProjectWaitlisted,
  };
}

export function useSuspenseWorkspaceAccessControl({ virtualLabId, projectId }: Props) {
  const { data, error } = useWorkspaceSuspenseQuery(ViewerMembershipsDocument, {
    errorPolicy: 'all',
  });
  const roles = makeRoles(data?.viewer.memberships, virtualLabId, projectId);
  return { error, hasWorkspaceAccess: hasWorkspaceAccess(roles) };
}
