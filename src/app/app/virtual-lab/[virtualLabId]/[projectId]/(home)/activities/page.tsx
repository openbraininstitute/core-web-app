import { RedirectType, redirect } from 'next/navigation';
import { Suspense } from 'react';

import { tryCatch } from '@/api/utils';
import { ProjectShellDocument } from '@/api/workspace-manager/gql/graphql';
import { query } from '@/api/workspace-manager/server';
import { config } from '@/config';
import { HydrateClient } from '@/query-provider/server';
import { ProjectActivities } from '@/ui/segments/project/activities';

import type { Metadata } from 'next';
import type { ServerSideComponentProp } from '@/types/common';

export async function generateMetadata({
  params,
}: ServerSideComponentProp<{ virtualLabId: string; projectId: string }, null>): Promise<Metadata> {
  const { projectId } = await params;

  const { data } = await tryCatch(
    query({ query: ProjectShellDocument, variables: { projectUuid: projectId } })
  );
  const res = data?.data?.project;
  const projectName = res?.name ?? 'Project';

  const title = `Project: ${projectName} - Activities | Open Brain Institute`;
  const description = `View and manage activities for ${projectName} on the Open Brain Institute.`;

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
}: ServerSideComponentProp<{ virtualLabId: string; projectId: string }, null>) {
  const { projectId } = await promisedParams;

  const { data, error } = await tryCatch(
    query({ query: ProjectShellDocument, variables: { projectUuid: projectId } })
  );

  if (!data?.data?.project || error) {
    redirect(`${config.ROOT_ROUTE}/sync`, RedirectType.replace);
  }

  return (
    <HydrateClient>
      <div className="flex flex-col gap-6 pr-1.5 h-full">
        <Suspense>
          <ProjectActivities />
        </Suspense>
      </div>
    </HydrateClient>
  );
}
