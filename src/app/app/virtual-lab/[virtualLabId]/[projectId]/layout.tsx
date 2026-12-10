import { RedirectType, redirect } from 'next/navigation';

import { tryCatch } from '@/api/utils';
import { activateEnrolment } from '@/api/workspace-manager/queries/course';
import { getProject } from '@/api/workspace-manager/queries/project';
import { getMyMemberships } from '@/api/workspace-manager/queries/viewer';
import { getVirtualLab } from '@/api/workspace-manager/queries/virtual-lab';
import { Role } from '@/api/workspace-manager/types/schema';
import { config } from '@/config';
import { shouldRehome } from '@/features/shared-links/helpers';
import { resolveSharedLinkRedirect } from '@/features/shared-links/server';
import { getQueryClient } from '@/query-provider/server';
import { ProjectRootLayout } from '@/ui/layouts/project-root-layout';
import { Container as AiContainer } from '@/ui/segments/ai/container';
import { SpaceManagerContainer } from '@/ui/segments/workspaces/space-manager';
import { WorkspaceTopMenu } from '@/ui/segments/workspaces/top-menu';
import { workspaceManagerKeys } from '@/ui/use-query-keys/workspace-manager';

import type { ReactNode } from 'react';

type Props = {
  children: ReactNode;
  params: Promise<{ virtualLabId: string; projectId: string }>;
};

export default async function Layout({ children, params: promisedParams }: Props) {
  const { virtualLabId, projectId } = await promisedParams;
  const queryClient = getQueryClient();

  const workspace = { virtualLabId, projectId };
  const [{ data, error }, { data: memberships }] = await Promise.all([
    tryCatch(
      queryClient.fetchQuery({
        queryKey: workspaceManagerKeys.projectDetail(workspace),
        queryFn: () => getProject({ context: workspace }),
      })
    ),
    tryCatch(
      queryClient.fetchQuery({
        queryKey: workspaceManagerKeys.memberships(),
        queryFn: getMyMemberships,
      })
    ),
  ]);

  if (
    memberships &&
    shouldRehome({ workspace, memberships, hasProject: !!data, projectError: error })
  ) {
    redirect(await resolveSharedLinkRedirect({ workspace, memberships }), RedirectType.replace);
  }

  if (!data || error) {
    redirect(`${config.ROOT_ROUTE}/sync`, RedirectType.replace);
  }

  if (data.viewerRole === Role.Waitlisted) {
    const lab = await getVirtualLab({ virtualLabId });
    const startDate = lab.course?.startDate ? new Date(lab.course.startDate) : null;
    const courseId = lab.course?.uuid;

    if (!startDate || startDate > new Date()) {
      redirect(
        `${config.ROOT_ROUTE}/virtual-lab/${virtualLabId}/${projectId}/course-not-started`,
        RedirectType.replace
      );
    }

    if (courseId) {
      await activateEnrolment({ courseId });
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
