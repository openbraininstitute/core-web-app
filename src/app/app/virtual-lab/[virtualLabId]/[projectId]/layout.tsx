import { RedirectType, redirect } from 'next/navigation';
import { Suspense } from 'react';

import { tryCatch } from '@/api/utils';
import { activateEnrolment } from '@/api/virtual-lab-svc/queries/course';
import { getProject } from '@/api/virtual-lab-svc/queries/project';
import { getUserGroups } from '@/api/virtual-lab-svc/queries/user';
import { getVirtualLab } from '@/api/virtual-lab-svc/queries/virtual-lab';
import { config } from '@/config';
import { PinnedWalkthrough } from '@/features/learn/walkthroughs/components/pinned-walkthrough';
import { ProjectPageSkeleton } from '@/features/page-skeletons/components/project-page-skeleton';
import { shouldRehome } from '@/features/shared-links/helpers';
import { resolveSharedLinkRedirect } from '@/features/shared-links/server';
import { makeRoles } from '@/hooks/use-user-membership';
import { firstQueryKeys, waitForFirstData } from '@/query-provider/first-data';
import { getQueryClient, HydrateClient } from '@/query-provider/server';
import { WorkspaceProvider } from '@/ui/hooks/workspace-provider';
import { ProjectAccess, ProjectRootLayout } from '@/ui/layouts/project-root-layout';
import { Container as AiContainer } from '@/ui/segments/ai/container';
import { ProjectToolbar } from '@/ui/segments/workspaces/project-toolbar';
import { SpaceManagerContainer } from '@/ui/segments/workspaces/space-manager';
import { keyBuilder } from '@/ui/use-query-keys/workspace';

import type { ReactNode } from 'react';

type Props = {
  children: ReactNode;
  params: Promise<{ virtualLabId: string; projectId: string }>;
};

async function ProjectGate({ children, params: promisedParams }: Props) {
  const [{ virtualLabId, projectId }, queryClient] = await Promise.all([
    promisedParams,
    getQueryClient(),
  ]);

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

  const workspace = { virtualLabId, projectId };
  const groups = userGroups.data;

  if (groups && shouldRehome({ workspace, groups, hasProject: !!data, projectError: error })) {
    redirect(await resolveSharedLinkRedirect({ workspace, groups }), RedirectType.replace);
  }

  if (!data || error) {
    redirect(`${config.ROOT_ROUTE}/sync`, RedirectType.replace);
  }

  const { isVirtualLabAdmin } = makeRoles(groups ?? undefined, virtualLabId, projectId);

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

  await waitForFirstData();

  return (
    <HydrateClient
      only={[
        keyBuilder.membership(),
        keyBuilder.getWorkspace({ virtualLabId, projectId }),
        ...firstQueryKeys(),
      ]}
    >
      <ProjectAccess>{children}</ProjectAccess>
    </HydrateClient>
  );
}

export default function Layout({ children, params }: Props) {
  return (
    <WorkspaceProvider>
      <div className="h-screen w-full">
        <ProjectRootLayout>
          <div className="w-full [grid-area:header]">
            <ProjectToolbar />
          </div>
          <div
            id="workspace-body"
            className="secondary-scrollbar w-full overflow-x-hidden overflow-y-auto py-3 pr-(--page-gutter) [grid-area:main]"
          >
            <Suspense fallback={<ProjectPageSkeleton />}>
              <ProjectGate params={params}>{children}</ProjectGate>
            </Suspense>
          </div>
          <SpaceManagerContainer />
          <AiContainer />
          <PinnedWalkthrough />
        </ProjectRootLayout>
      </div>
    </WorkspaceProvider>
  );
}
