import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { tryCatch } from '@/api/utils';
import {
  ProjectNameDocument,
  ViewerMembershipsDocument,
} from '@/api/workspace-manager/gql/graphql';
import { query } from '@/api/workspace-manager/server';
import { makeRoles } from '@/hooks/use-user-membership';
import { Credits } from '@/ui/segments/project/credits';

import type { Metadata } from 'next';
import type { ServerSideComponentProp, WorkspaceContext } from '@/types/common';

export async function generateMetadata({
  params,
}: ServerSideComponentProp<WorkspaceContext, null>): Promise<Metadata> {
  const { projectId } = await params;

  const { data: res } = await tryCatch(
    query({ query: ProjectNameDocument, variables: { projectUuid: projectId } })
  );
  const projectName = res?.data?.project?.name ?? 'Project';

  const title = `Project: ${projectName} - Credits | Open Brain Institute`;
  const description = `Manage credits and billing for ${projectName} on the Open Brain Institute.`;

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

export default async function CreditsPage({
  params: promisedParams,
}: ServerSideComponentProp<WorkspaceContext, null>) {
  const { virtualLabId, projectId } = await promisedParams;

  try {
    const { data } = await query({ query: ViewerMembershipsDocument });
    const { isProjectMember, isVirtualLabMember } = makeRoles(
      data?.viewer.memberships,
      virtualLabId,
      projectId
    );
    if (!isProjectMember && !isVirtualLabMember) {
      throw new Error('User not allowed to access this page');
    }
  } catch {
    notFound();
  }

  return (
    <Suspense>
      <Credits />
    </Suspense>
  );
}
