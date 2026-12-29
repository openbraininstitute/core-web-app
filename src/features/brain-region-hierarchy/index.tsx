'use client';

import { useAtomValue, useSetAtom } from 'jotai';

import { userJourneyTracker } from '@/components/explore-section/Literature/user-journey';
import { Tree } from '@/components/tree';
import { scrollToNode } from '@/components/tree/elements/helpers';
import { TreeSearch } from '@/components/tree/elements/search';
import { DEFAULT_PAGE_NUMBER } from '@/constants';
import { BrainRegionHierarchyNodeRender } from '@/features/brain-region-hierarchy/components/node-render';
import {
  brainRegionSidebarAtom,
  usePrimaryExtendedHierarchySpeciesQuery,
} from '@/features/brain-region-hierarchy/context';
import { makeBrainRegionClickEvent } from '@/features/brain-region-hierarchy/event';
import { useWorkspaceHierarchyRegistry } from '@/features/brain-region-hierarchy/hooks';
import { useHierarchyRuntimeMetadataQuery } from '@/features/brain-region-hierarchy/hooks/use-brain-region-species';
import { useRetryFailedQueries } from '@/ui/hooks/use-retry-failed-queries';
import { PanelState } from '@/ui/molecules/panel-state';
import { PanelStatus } from '@/ui/molecules/panel-state/constants';
import { corePageNumberAtom } from '@/ui/segments/data-table/elements/context';
import { classNames } from '@/util/utils';
import { HydrateWrapper } from '@/wrappers/hydrate-wrapper';

import type { ReactNode } from 'react';
import type { IBrainRegionHierarchy } from '@/api/entitycore/types/entities/brain-region';
import type { RenderNodeProps, TTreeNode } from '@/components/tree/types';

export function BrainRegionHierarchy({
  dataKey,
  onClickCallback,
}: {
  dataKey: string;
  onClickCallback?: (node: TTreeNode) => void;
}) {
  const isCollapsed = useAtomValue(brainRegionSidebarAtom);
  const { result: brainRegionHierarchyResult, loading } = usePrimaryExtendedHierarchySpeciesQuery();
  const { changeBrainRegion, selectedBrainRegion, workspaceHierarchyId } =
    useWorkspaceHierarchyRegistry();
  const { runtimeHierarchyById } = useHierarchyRuntimeMetadataQuery();
  const setPageNumber = useSetAtom(corePageNumberAtom(dataKey));
  const retry = useRetryFailedQueries();

  if (loading) {
    return (
      <PanelState
        hasRows
        className="text-primary-9"
        status={PanelStatus.Loading}
        title="Loading brain regions"
      />
    );
  }

  if (!brainRegionHierarchyResult) {
    return (
      <PanelState
        hasRows
        className="text-primary-9"
        status={PanelStatus.Failed}
        title="The brain regions did not arrive"
        description="Try again in a moment."
        onRetry={retry}
      />
    );
  }
  const fallbackDefaultRegionId =
    runtimeHierarchyById.get(workspaceHierarchyId)?.fallbackDefaultSelectedRegionId ?? '';
  const defaultBrainRegion =
    selectedBrainRegion?.id ||
    brainRegionHierarchyResult.options.find((option) => option.value === fallbackDefaultRegionId)
      ?.value ||
    brainRegionHierarchyResult.options.at(0)?.value;

  const onClick = (clickedNode: TTreeNode) => {
    changeBrainRegion(clickedNode as IBrainRegionHierarchy);
    scrollToNode(clickedNode as IBrainRegionHierarchy, 'center');
    setPageNumber(DEFAULT_PAGE_NUMBER);
    makeBrainRegionClickEvent({
      dataKey,
      node: clickedNode as IBrainRegionHierarchy,
    });
    onClickCallback?.(clickedNode);
    userJourneyTracker.registerBrainRegionClick(clickedNode.name);
  };

  return (
    <div
      className={classNames(
        'group flex h-full min-h-0 flex-col transition-all duration-300 ease-in-out',
        isCollapsed ? 'collapsed w-full' : 'w-full'
      )}
    >
      <div className="flex h-full min-h-0 w-full flex-col gap-4 overflow-hidden p-4 pt-0">
        <div className="flex h-full min-h-0 flex-col items-center justify-start">
          <div
            className={classNames(
              'flex min-h-0 w-full flex-col gap-4 overflow-hidden transition-all duration-300 ease-in-out',
              isCollapsed ? 'invisible max-h-0 opacity-0' : 'visible h-full opacity-100'
            )}
          >
            <HydrateWrapper>
              <TreeSearch options={brainRegionHierarchyResult.options} onSelect={onClick} />
            </HydrateWrapper>
            {brainRegionHierarchyResult.nodes && (
              <HydrateWrapper>
                <Tree
                  dataKey={dataKey}
                  data={brainRegionHierarchyResult.nodes}
                  height="100%"
                  defaultExpandedNodes={defaultBrainRegion ? [defaultBrainRegion] : []}
                  indentation={{
                    v: true,
                    h: false,
                  }}
                  selectedNode={(selectedBrainRegion as unknown as TTreeNode) ?? null}
                  onClick={onClick}
                  renderNode={
                    BrainRegionHierarchyNodeRender as (
                      props: RenderNodeProps<TTreeNode>
                    ) => ReactNode
                  }
                />
              </HydrateWrapper>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default BrainRegionHierarchy;
