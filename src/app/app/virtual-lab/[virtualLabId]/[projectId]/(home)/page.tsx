import { tryCatch } from '@/api/utils';
import { ProjectShellDocument } from '@/api/workspace-manager/gql/graphql';
import { query } from '@/api/workspace-manager/server';
import { GetStartedCards } from '@/ui/segments/project/get-started/sections/get-started-cards';

import type { Metadata } from 'next';
import type { ServerSideComponentProp, WorkspaceContext } from '@/types/common';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: ServerSideComponentProp<WorkspaceContext, null>): Promise<Metadata> {
  const { projectId } = await params;

  const { data } = await tryCatch(
    query({ query: ProjectShellDocument, variables: { projectUuid: projectId } })
  );
  const res = data?.data?.project;
  const projectName = res?.name ?? 'Project';
  const projectDescription = res?.description ?? '';

  const title = `Project: ${projectName} - Get Started | Open Brain Institute`;
  const description =
    projectDescription ||
    `Get started with ${projectName}. Access curated data, workflows, notebooks, and tutorials on the Open Brain Institute.`;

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

export default async function Page(_props: ServerSideComponentProp<WorkspaceContext, null>) {
  return (
    <div className="flex w-full flex-col gap-4 pr-2">
      <GetStartedCards />
    </div>
  );
}
