import { useQuery, useSuspenseQuery } from '@apollo/client/react';

import { getFragmentData } from '@/api/workspace-manager/gql';
import {
  ViewerMembershipsDocument,
  ViewerMembershipsFragmentDoc,
  WorkspaceMembershipDocument,
} from '@/api/workspace-manager/gql/graphql';

import type { FragmentType } from '@/api/workspace-manager/gql';
import type { ViewerMembershipsFragment } from '@/api/workspace-manager/gql/graphql';

export type WorkspaceRoles = {
  isVirtualLabMember: boolean;
  isVirtualLabAdmin: boolean;
  isProjectMember: boolean;
  isProjectAdmin: boolean;
  isProjectWaitlisted: boolean;
};

export type MaskedMemberships = FragmentType<typeof ViewerMembershipsFragmentDoc>;

/**
 * Roles in one workspace from the caller's memberships (`viewer.memberships`). A waitlisted
 * project member is neither member nor admin. Works on the server and in the browser.
 */
export function makeRoles(
  memberships: MaskedMemberships | ViewerMembershipsFragment | null | undefined,
  virtualLabId: string | undefined,
  projectId: string | undefined
): WorkspaceRoles {
  const data = getFragmentData(ViewerMembershipsFragmentDoc, memberships as MaskedMemberships);
  const lab = data?.virtualLabs.find((m) => m.virtualLabUuid === virtualLabId);
  const project = data?.projects.find((m) => m.projectUuid === projectId);
  const isProjectWaitlisted = project?.role === 'WAITLISTED';
  return {
    isVirtualLabMember: !!lab,
    isVirtualLabAdmin: lab?.role === 'ADMIN',
    isProjectMember: !!project && !isProjectWaitlisted,
    isProjectAdmin: project?.role === 'ADMIN',
    isProjectWaitlisted,
  };
}

export function hasWorkspaceAccess(roles: WorkspaceRoles) {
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

/**
 * The caller's roles in one lab (and project), the lab's owner and its course.
 * Reads `viewerRole`, which the server takes from the token grants: no Keycloak call.
 * Lists of admins are not here: a team screen reads its `members`.
 */
export function useWorkspaceMembership({ virtualLabId, projectId }: Props) {
  const { data, loading } = useQuery(WorkspaceMembershipDocument, {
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
  const isProjectWaitlisted = projectRole === 'WAITLISTED';

  return {
    isLoading: loading,
    course: lab?.course ?? null,
    virtualLabOwnerId: lab?.ownerId,
    viewerId: data?.viewer.uuid,
    isVirtualLabMember: !!labRole,
    isVirtualLabAdmin: labRole === 'ADMIN',
    isVirtualLabOwner: !!lab && lab.ownerId === data?.viewer.uuid,
    isProjectMember: !!projectRole && !isProjectWaitlisted,
    isProjectAdmin: projectRole === 'ADMIN',
    isProjectWaitlisted,
  };
}

/** Suspends until the caller's memberships are known. A failed read keeps the page open
 * (the server still refuses what the caller may not see). */
export function useSuspenseWorkspaceAccessControl({ virtualLabId, projectId }: Props) {
  const { data, error } = useSuspenseQuery(ViewerMembershipsDocument, { errorPolicy: 'all' });
  const roles = makeRoles(data?.viewer.memberships, virtualLabId, projectId);
  return { error, hasWorkspaceAccess: hasWorkspaceAccess(roles) };
}
