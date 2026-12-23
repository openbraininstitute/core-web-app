'use client';

import { use } from 'react';

import { DataInnerLayout } from '@/ui/layouts/explore-inner-layout';
import { DataLayout } from '@/ui/layouts/explore-layout';
import { dataTour, useNextStepOnboarding } from '@/ui/segments/app-setup/discover-app';
import { ContributionModal } from '@/ui/segments/contribute/modal';
import { DefaultContent as ExploreDefaultContent } from '@/ui/segments/explore/default-content';
import { AppUInterfaceSection, resolveDataKey } from '@/utils/key-builder';

import type { ReactNode } from 'react';
import type { WorkspaceContext } from '@/types/common';

export default function Page({
  children,
  params,
}: { params: Promise<WorkspaceContext> } & {
  children: ReactNode;
}) {
  const { projectId } = use(params);
  const dataKey = resolveDataKey({ projectId, section: AppUInterfaceSection.Data });
  useNextStepOnboarding({ condition: true, tour: dataTour });

  return (
    <DataLayout>
      <DataInnerLayout>
        <ExploreDefaultContent dataKey={dataKey}>{children}</ExploreDefaultContent>
        <ContributionModal />
      </DataInnerLayout>
    </DataLayout>
  );
}
