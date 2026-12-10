import { RedirectType, redirect } from 'next/navigation';

import { tryCatch } from '@/api/utils';
import { getProject } from '@/api/workspace-manager/queries/project';
import { getMyMemberships } from '@/api/workspace-manager/queries/viewer';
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
import { workspaceManagerKeys } from '@/ui/use-query-keys/workspace-manager';

import type { PropsWithChildren } from 'react';
import type { ServerSideComponentProp } from '@/types/common';

export default async function Layout({
  params: promisedParams,
  children,
}: ServerSideComponentProp<{ virtualLabId: string; projectId: string }, null> & PropsWithChildren) {
  const { virtualLabId, projectId } = await promisedParams;
  const queryClient = getQueryClient();
  const client = getClient();
  queryClient.prefetchQuery({
    queryKey: workspaceManagerKeys.memberships(),
    queryFn: getMyMemberships,
  });

  const { data, error } = await tryCatch(
    queryClient.fetchQuery({
      queryKey: workspaceManagerKeys.projectDetail({ virtualLabId, projectId }),
      queryFn: () => getProject({ context: { virtualLabId, projectId } }),
    })
  );

  if (!data || error) {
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
        <LeftMenu className="w-full" />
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
