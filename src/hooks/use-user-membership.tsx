import { useQueries, useSuspenseQuery } from '@tanstack/react-query';

import { getProject } from '@/api/workspace-manager/queries/project';
import { getMyMemberships, getProfile } from '@/api/workspace-manager/queries/viewer';
import { getVirtualLab } from '@/api/workspace-manager/queries/virtual-lab';
import { Role } from '@/api/workspace-manager/types/schema';
import { workspaceManagerKeys } from '@/ui/use-query-keys/workspace-manager';

import type { TUserMemberships } from '@/api/workspace-manager/types/schema';

export type TWorkspaceRoles = {
  isVirtualLabMember: boolean;
  isVirtualLabAdmin: boolean;
  isProjectMember: boolean;
  isProjectAdmin: boolean;
  isProjectWaitlisted: boolean;
};

export function makeRoles(
  memberships: TUserMemberships | null | undefined,
  virtualLabId: string | undefined,
  projectId: string | undefined
): TWorkspaceRoles {
  const lab = memberships?.virtualLabs.find((m) => m.virtualLabUuid === virtualLabId);
  const project = memberships?.projects.find((m) => m.projectUuid === projectId);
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
  const context = { virtualLabId: virtualLabId ?? '', projectId: projectId ?? '' };
  const [
    { data: profile, isLoading: loadingProfile },
    { data: lab, isLoading: loadingLab },
    { data: project, isLoading: loadingProject },
  ] = useQueries({
    queries: [
      { queryKey: workspaceManagerKeys.profile(), queryFn: getProfile },
      {
        queryKey: workspaceManagerKeys.labDetail(context.virtualLabId),
        queryFn: () => getVirtualLab({ virtualLabId: context.virtualLabId }),
        enabled: !!virtualLabId,
      },
      {
        queryKey: workspaceManagerKeys.projectDetail(context),
        queryFn: () => getProject({ context }),
        enabled: !!virtualLabId && !!projectId,
      },
    ],
  });

  const labRole = lab?.viewerRole;
  const projectRole = project?.viewerRole;
  const isProjectWaitlisted = projectRole === Role.Waitlisted;

  return {
    isLoading: loadingProfile || loadingLab || loadingProject,
    course: lab?.course ?? null,
    virtualLabOwnerId: lab?.ownerId,
    viewerId: profile?.uuid,
    isVirtualLabMember: !!labRole,
    isVirtualLabAdmin: labRole === Role.Admin,
    isVirtualLabOwner: !!lab && !!profile && lab.ownerId === profile.uuid,
    isProjectMember: !!projectRole && !isProjectWaitlisted,
    isProjectAdmin: projectRole === Role.Admin,
    isProjectWaitlisted,
  };
}

export function useSuspenseWorkspaceAccessControl({ virtualLabId, projectId }: Props) {
  const { data, error } = useSuspenseQuery({
    queryKey: workspaceManagerKeys.memberships(),
    queryFn: getMyMemberships,
    staleTime: Infinity,
  });
  return {
    error,
    hasWorkspaceAccess: hasWorkspaceAccess(makeRoles(data, virtualLabId, projectId)),
  };
}
