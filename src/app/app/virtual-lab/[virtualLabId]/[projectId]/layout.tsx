import { RedirectType, redirect } from 'next/navigation';

import { tryCatch } from '@/api/utils';
import { unwrapPayload } from '@/api/workspace-manager/errors';
import {
  ActivateEnrolmentDocument,
  ProjectShellCourseDocument,
  ProjectShellDocument,
  Role,
  ViewerMembershipsDocument,
} from '@/api/workspace-manager/gql/graphql';
import { getClient, query } from '@/api/workspace-manager/server';
import { config } from '@/config';
import { shouldRehome } from '@/features/shared-links/helpers';
import { resolveSharedLinkRedirect } from '@/features/shared-links/server';
import { ProjectRootLayout } from '@/ui/layouts/project-root-layout';
import { Container as AiContainer } from '@/ui/segments/ai/container';
import { SpaceManagerContainer } from '@/ui/segments/workspaces/space-manager';
import { WorkspaceTopMenu } from '@/ui/segments/workspaces/top-menu';

import type { ReactNode } from 'react';

type Props = {
  children: ReactNode;
  params: Promise<{ virtualLabId: string; projectId: string }>;
};

export default async function Layout({ children, params: promisedParams }: Props) {
  const { virtualLabId, projectId } = await promisedParams;

  const [projectResult, membershipsResult] = await Promise.all([
    tryCatch(query({ query: ProjectShellDocument, variables: { projectUuid: projectId } })),
    tryCatch(query({ query: ViewerMembershipsDocument })),
  ]);

  const workspace = { virtualLabId, projectId };
  const error = projectResult.error;
  const project =
    projectResult.data?.data?.project?.virtualLabUuid === virtualLabId
      ? projectResult.data.data.project
      : null;
  const memberships = membershipsResult.data?.data?.viewer.memberships;

  if (
    memberships &&
    shouldRehome({ workspace, memberships, hasProject: !!project, projectError: error })
  ) {
    redirect(await resolveSharedLinkRedirect({ workspace, memberships }), RedirectType.replace);
  }

  if (!project || error) {
    redirect(`${config.ROOT_ROUTE}/sync`, RedirectType.replace);
  }

  if (project.viewerRole === Role.Waitlisted) {
    const { data: courseData } = await query({
      query: ProjectShellCourseDocument,
      variables: { virtualLabUuid: virtualLabId },
    });
    const course = courseData?.virtualLab?.course;
    const startDate = course?.startDate ? new Date(course.startDate) : null;
    const courseId = course?.uuid;

    if (!startDate || startDate > new Date()) {
      redirect(
        `${config.ROOT_ROUTE}/virtual-lab/${virtualLabId}/${projectId}/course-not-started`,
        RedirectType.replace
      );
    }

    if (courseId) {
      const { data: activated } = await getClient().mutate({
        mutation: ActivateEnrolmentDocument,
        variables: { input: { courseUuid: courseId } },
      });
      unwrapPayload(activated?.activateEnrolment);
    }
  }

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
