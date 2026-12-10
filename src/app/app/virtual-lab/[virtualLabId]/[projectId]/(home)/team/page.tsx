import { Suspense } from 'react';

import { tryCatch } from '@/api/utils';
import { ProjectTeamDocument, ProjectTeamTitleDocument } from '@/api/workspace-manager/gql/graphql';
import { PreloadQuery, query } from '@/api/workspace-manager/server';
import { TeamManager } from '@/ui/segments/project/team/team';
import { ProjectTeamSkeleton } from '@/ui/segments/project/team/team-skeleton';

import type { Metadata } from 'next';
import type { ServerSideComponentProp, WorkspaceContext } from '@/types/common';

export async function generateMetadata({
  params,
}: ServerSideComponentProp<WorkspaceContext, null>): Promise<Metadata> {
  const { projectId } = await params;

  const { data: res } = await tryCatch(
    query({ query: ProjectTeamTitleDocument, variables: { projectUuid: projectId } })
  );
  const projectName = res?.data?.project?.name ?? 'Project';

  const title = `Project: ${projectName} - Members | Open Brain Institute`;
  const description = `View and manage team members for ${projectName} on the Open Brain Institute.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'website',
    },
  };
}

export default async function Home({
  params: promisedParams,
}: ServerSideComponentProp<WorkspaceContext, null>) {
  const { virtualLabId, projectId } = await promisedParams;

  return (
    <PreloadQuery
      query={ProjectTeamDocument}
      variables={{ virtualLabUuid: virtualLabId, projectUuid: projectId }}
    >
      <Suspense fallback={<ProjectTeamSkeleton />}>
        <div className="flex h-full w-full flex-col gap-6 p-3">
          <TeamManager />
        </div>
      </Suspense>
    </PreloadQuery>
  );
}
