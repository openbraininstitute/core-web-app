import { RedirectType, redirect } from 'next/navigation';

import { tryCatch } from '@/api/utils';
import { ProjectShellDocument } from '@/api/workspace-manager/gql/graphql';
import { PreloadQuery, query } from '@/api/workspace-manager/server';
import { config } from '@/config';
import { getQueryClient } from '@/query-provider/server';
import { getClient } from '@/services/sanity/client';
import { ProjectInnerLayout } from '@/ui/layouts/project-inner-layout';
import {
  getQuickAccessQuery,
  type IQuickAccessList,
  ProjectHomeGetStartedQuery,
  type TProjectHomeData,
  type TTutorial,
  TutorialQuery,
} from '@/ui/segments/project/get-started/query';
import { LeftMenu } from '@/ui/segments/project/left-nav-menu';
import { keyBuilder as keyBuilderExternal } from '@/ui/use-query-keys/third-parties';

import type { PropsWithChildren } from 'react';
import type { ServerSideComponentProp } from '@/types/common';

export default async function Layout({
  params: promisedParams,
  children,
}: ServerSideComponentProp<{ virtualLabId: string; projectId: string }, null> & PropsWithChildren) {
  const { projectId } = await promisedParams;
  const queryClient = getQueryClient();
  const client = getClient();
  const variables = { projectUuid: projectId };

  const { data, error } = await tryCatch(query({ query: ProjectShellDocument, variables }));

  if (!data?.data?.project || error) {
    redirect(`${config.ROOT_ROUTE}/sync`, RedirectType.replace);
  }

  queryClient.prefetchQuery({
    queryKey: keyBuilderExternal.discoverTutorialsList(),
    queryFn: () => client.fetch<Array<TTutorial>>(TutorialQuery, {}, { next: { revalidate: 0 } }),
  });

  queryClient.prefetchQuery({
    queryKey: keyBuilderExternal.quickAccessList(),
    queryFn: () =>
      client.fetch<Array<IQuickAccessList>>(getQuickAccessQuery(), {}, { next: { revalidate: 0 } }),
  });

  queryClient.prefetchQuery({
    queryKey: keyBuilderExternal.projectHomeGetStarted(),
    queryFn: () =>
      client.fetch<TProjectHomeData>(ProjectHomeGetStartedQuery, {}, { next: { revalidate: 0 } }),
  });

  return (
    <ProjectInnerLayout>
      <div
        id="project-left-menu"
        data-testid="project-left-menu"
        className="w-full pl-3 [grid-area:aside]"
      >
        {/* The banner in the menu reads the same project: streamed, no second request. */}
        <PreloadQuery query={ProjectShellDocument} variables={variables}>
          <LeftMenu className="w-full" />
        </PreloadQuery>
      </div>
      <div
        id="project-main-content"
        data-testid="project-main-content"
        className="secondary-scrollbar w-full overflow-y-auto [grid-area:main]"
      >
        {children}
      </div>
    </ProjectInnerLayout>
  );
}
