'use client';

import { usePathname } from 'next/navigation';
import { useRef } from 'react';

import { DataInnerLayout } from '@/ui/layouts/explore-inner-layout';
import { DataLayout } from '@/ui/layouts/explore-layout';
import { dataTour, useNextStepOnboarding } from '@/ui/segments/app-setup/discover-app';
import { ContributionModal } from '@/ui/segments/contribute/modal';
import { DefaultContent as ExploreDefaultContent } from '@/ui/segments/explore/default-content';
import { getEntityTypeFromUrlOnEntityScope } from '@/ui/segments/explore/helpers';
import { useDataMenu } from '@/ui/segments/explore/use-data-menu';
import { cn } from '@/utils/css-class';

import type { ReactNode } from 'react';
import type { WorkspaceContext } from '@/types/common';

export default function Page({
  children,
}: { params: Promise<WorkspaceContext> } & {
  children: ReactNode;
}) {
  const isAtlasShowing = !getEntityTypeFromUrlOnEntityScope(usePathname());
  const gridRef = useRef<HTMLDivElement>(null);
  const menu = useDataMenu({ isAtlasShowing });
  useNextStepOnboarding({ condition: true, tour: dataTour });

  return (
    <DataLayout>
      <DataInnerLayout
        ref={gridRef}
        columns={menu.columns}
        isDragging={menu.isDragging}
        className={cn(
          'transition-[padding] duration-350 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none',
          menu.isShut && 'pr-[calc(--spacing(1)+var(--page-gutter))] pl-3'
        )}
      >
        <ExploreDefaultContent menu={menu} gridRef={gridRef}>
          {children}
        </ExploreDefaultContent>
        <ContributionModal />
      </DataInnerLayout>
    </DataLayout>
  );
}
