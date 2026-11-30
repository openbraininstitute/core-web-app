import { RedirectType, redirect } from 'next/navigation';

import { tryCatch } from '@/api/utils';
import { activateEnrolment } from '@/api/virtual-lab-svc/queries/course';
import { getProject } from '@/api/virtual-lab-svc/queries/project';
import { getUserGroups } from '@/api/virtual-lab-svc/queries/user';
import { getVirtualLab } from '@/api/virtual-lab-svc/queries/virtual-lab';
import { config } from '@/config';
import { resolveSharedLinkRedirect } from '@/features/shared-links/server';
import { hasWorkspaceAccess, makeRoles } from '@/hooks/use-user-membership';
import { getQueryClient } from '@/query-provider/server';
import { ProjectRootLayout } from '@/ui/layouts/project-root-layout';
import { Container as AiContainer } from '@/ui/segments/ai/container';
import { SpaceManagerContainer } from '@/ui/segments/workspaces/space-manager';
import { WorkspaceTopMenu } from '@/ui/segments/workspaces/top-menu';
import { keyBuilder } from '@/ui/use-query-keys/workspace';

import type { ReactNode } from 'react';

type Props = {
  children: ReactNode;
  params: Promise<{ virtualLabId: string; projectId: string }>;
};

export default async function Layout({ children, params: promisedParams }: Props) {
  const { virtualLabId, projectId } = await promisedParams;
  const queryClient = getQueryClient();

  // independent reads: fetched together, so the guard adds no round trip for members
  const [{ data, error }, userGroups] = await Promise.all([
    tryCatch(
      queryClient.fetchQuery({
        queryKey: keyBuilder.getWorkspace({ virtualLabId, projectId }),
        queryFn: () => getProject({ virtualLabId, projectId }),
      })
    ),
    tryCatch(
      queryClient.fetchQuery({
        queryKey: keyBuilder.membership(),
        queryFn: getUserGroups,
      })
    ),
  ]);

  const roles = makeRoles(userGroups.data ?? undefined, virtualLabId, projectId);

  const canOpen = !!data && (hasWorkspaceAccess(roles) || roles.isProjectWaitlisted);

  if (userGroups.data && !canOpen) {
    redirect(
      await resolveSharedLinkRedirect({
        workspace: { virtualLabId, projectId },
        groups: userGroups.data,
      }),
      RedirectType.replace
    );
  }

  if (!data || error) {
    redirect(`${config.ROOT_ROUTE}/sync`, RedirectType.replace);
  }

  const { isVirtualLabAdmin } = roles;

  if (data.is_waitlisted && !isVirtualLabAdmin) {
    const lab = await getVirtualLab({ id: virtualLabId });
    const startDate = lab?.course?.start_date ? new Date(lab.course.start_date) : null;
    const courseId = lab?.course?.id;

    if (!startDate || startDate > new Date()) {
      redirect(
        `${config.ROOT_ROUTE}/virtual-lab/${virtualLabId}/${projectId}/course-not-started`,
        RedirectType.replace
      );
    }

    if (courseId) {
      await activateEnrolment(courseId);
    }
  }

  // Prefetch here only together with `HydrateClient` (`@/query-provider/server`).

  return (
    <div className="h-screen w-full">
      <ProjectRootLayout>
        <div className="w-full p-3 pb-0 [grid-area:header]">
          <WorkspaceTopMenu />
        </div>
        <div
          id="workspace-body"
          className="secondary-scrollbar w-full overflow-x-hidden overflow-y-auto pb-2 [grid-area:main]"
        >
          {children}
        </div>
        <SpaceManagerContainer />
        <AiContainer />
      </ProjectRootLayout>
    </div>
  );
}
