'use client';

import { useAtomValue } from 'jotai';
import { usePathname } from 'next/navigation';
import { use } from 'react';

import { isDataMenuHiddenAtom } from '@/features/brain-atlas-viewer/atoms';
import { DataInnerLayout } from '@/ui/layouts/explore-inner-layout';
import { DataLayout } from '@/ui/layouts/explore-layout';
import { dataTour, useNextStepOnboarding } from '@/ui/segments/app-setup/discover-app';
import { ContributionModal } from '@/ui/segments/contribute/modal';
import { DefaultContent as ExploreDefaultContent } from '@/ui/segments/explore/default-content';
import { getEntityTypeFromUrlOnEntityScope } from '@/ui/segments/explore/helpers';
import { cn } from '@/utils/css-class';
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
  const isAtlasShowing = !getEntityTypeFromUrlOnEntityScope(usePathname());
  const isMenuHidden = useAtomValue(isDataMenuHiddenAtom) && isAtlasShowing;
  useNextStepOnboarding({ condition: true, tour: dataTour });

  return (
    <DataLayout>
      <DataInnerLayout
        className={cn(
          'w-auto',
          isAtlasShowing &&
            'transition-[margin-left,padding-right] duration-350 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none',
          isMenuHidden && '-ml-102 pr-[calc(--spacing(1)+var(--page-gutter))]'
        )}
      >
        <ExploreDefaultContent dataKey={dataKey} isMenuHidden={isMenuHidden}>
          {children}
        </ExploreDefaultContent>
        <ContributionModal />
      </DataInnerLayout>
    </DataLayout>
  );
}
