import { RedirectType, redirect } from 'next/navigation';

import { tryCatch } from '@/api/utils';
import { getProject } from '@/api/virtual-lab-svc/queries/project';
import { getUserGroups } from '@/api/virtual-lab-svc/queries/user';
import { config } from '@/config';
import { TUTORIALS } from '@/features/learn/tutorials/content';
import { addFirstData, waitForFirstData } from '@/query-provider/first-data';
import { getQueryClient, HydrateClient } from '@/query-provider/server';
import { getClient } from '@/services/sanity/client';
import { ProjectInnerLayout } from '@/ui/layouts/project-inner-layout';
import {
  getQuickAccessQuery,
  type IQuickAccessList,
  ProjectHomeGetStartedQuery,
  type TProjectHomeData,
} from '@/ui/segments/project/get-started/query';
import { LeftMenu } from '@/ui/segments/project/left-nav-menu';
import { keyBuilder as keyBuilderExternal } from '@/ui/use-query-keys/third-parties';
import { keyBuilder } from '@/ui/use-query-keys/workspace';

import type { PropsWithChildren } from 'react';

export default async function Layout({
  params: promisedParams,
  children,
}: { params: Promise<{ virtualLabId: string; projectId: string }> } & PropsWithChildren) {
  const [{ virtualLabId, projectId }, queryClient] = await Promise.all([
    promisedParams,
    getQueryClient(),
  ]);
  const client = getClient();
  addFirstData(
    queryClient.prefetchQuery({
      queryKey: keyBuilder.membership(),
      queryFn: getUserGroups,
    })
  );

  addFirstData(
    queryClient.prefetchQuery({
      queryKey: keyBuilderExternal.quickAccessList(),
      queryFn: () =>
        client.fetch<Array<IQuickAccessList>>(
          getQuickAccessQuery(),
          {},
          { next: { revalidate: 0 } }
        ),
    })
  );

  addFirstData(
    queryClient.prefetchQuery({
      queryKey: keyBuilderExternal.projectHomeGetStarted(),
      queryFn: () =>
        client.fetch<TProjectHomeData>(ProjectHomeGetStartedQuery, {}, { next: { revalidate: 0 } }),
    })
  );

  const { data, error } = await tryCatch(
    queryClient.fetchQuery({
      queryKey: keyBuilder.getWorkspace({ virtualLabId, projectId }),
      queryFn: () => getProject({ virtualLabId, projectId }),
    })
  );

  if (!data || error) {
    redirect(`${config.ROOT_ROUTE}/sync`, RedirectType.replace);
  }

  await waitForFirstData();

  return (
    <HydrateClient
      only={[keyBuilderExternal.quickAccessList(), keyBuilderExternal.projectHomeGetStarted()]}
    >
      <ProjectInnerLayout>
        <div
          id="project-left-menu"
          data-testid="project-left-menu"
          className="w-full pl-3 [grid-area:aside]"
        >
          <LeftMenu className="w-full" tutorialCount={TUTORIALS.length} />
        </div>
        <div
          id="project-main-content"
          data-testid="project-main-content"
          className="secondary-scrollbar w-full overflow-y-auto pr-(--page-gutter) pb-3 [grid-area:main]"
        >
          {children}
        </div>
      </ProjectInnerLayout>
    </HydrateClient>
  );
}
