import { notFound } from 'next/navigation';
import { Suspense } from 'react';

import { tryCatch } from '@/api/utils';
import { getProject } from '@/api/workspace-manager/queries/project';
import { getMyMemberships } from '@/api/workspace-manager/queries/viewer';
import { makeRoles } from '@/hooks/use-user-membership';
import { getQueryClient, HydrateClient } from '@/query-provider/server';
import { Credits } from '@/ui/segments/project/credits';
import { workspaceManagerKeys } from '@/ui/use-query-keys/workspace-manager';

import type { Metadata } from 'next';
import type { ServerSideComponentProp, WorkspaceContext } from '@/types/common';

export async function generateMetadata({
  params,
}: ServerSideComponentProp<WorkspaceContext, null>): Promise<Metadata> {
  const { virtualLabId, projectId } = await params;
  const queryClient = getQueryClient();

  const { data: res } = await tryCatch(
    queryClient.fetchQuery({
      queryKey: workspaceManagerKeys.projectDetail({ virtualLabId, projectId }),
      queryFn: () => getProject({ context: { virtualLabId, projectId } }),
    })
  );
  const projectName = res?.name ?? 'Project';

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
  const queryClient = getQueryClient();

  try {
    const result = await queryClient.fetchQuery({
      queryKey: workspaceManagerKeys.memberships(),
      queryFn: getMyMemberships,
    });

    const { isProjectMember, isVirtualLabMember } = makeRoles(result, virtualLabId, projectId);
    if (!isProjectMember && !isVirtualLabMember) {
      throw new Error('User not allowed to access this page');
    }
  } catch {
    notFound();
  }

  return (
    <HydrateClient>
      <Suspense>
        <Credits />
      </Suspense>
    </HydrateClient>
  );
}
