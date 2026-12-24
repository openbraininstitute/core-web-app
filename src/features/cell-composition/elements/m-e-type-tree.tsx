import { useCallback, useState } from 'react';
import { match, P } from 'ts-pattern';

import Tree from '@/components/tree';
import { renderFloatNumber } from '@/entity-configuration/definitions/renderer';
import { useWorkspaceHierarchyRegistry } from '@/features/brain-region-hierarchy/hooks';
import {
  useAnnotationTypesQuery,
  useCellCompositionQuery,
} from '@/features/cell-composition/context';
import { DensityOrCountToggle } from '@/features/cell-composition/elements/composition-type-toggle';
import Node from '@/features/cell-composition/elements/default-node';
import { getMetric, metricToUnit } from '@/features/cell-composition/elements/helpers';
import { useRetryFailedQueries } from '@/ui/hooks/use-retry-failed-queries';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { PanelState } from '@/ui/molecules/panel-state';
import { PanelStatus } from '@/ui/molecules/panel-state/constants';
import { classNames } from '@/util/utils';
import { cn } from '@/utils/css-class';

import type { RenderNodeProps } from '@/components/tree/types';
import type { DensityOrCount, TreeNode } from '@/features/cell-composition/types';

export function CellCompositionMETypeTree() {
  const { virtualLabId, projectId } = useWorkspace();
  const { selectedBrainRegion } = useWorkspaceHierarchyRegistry();

  const [densityOrCount, setDensityOrCount] = useState<DensityOrCount>('count');
  const {
    result: annotations,
    loading: loadingAnnotation,
    error: annotationError,
  } = useAnnotationTypesQuery({
    virtualLabId,
    projectId,
  });
  const {
    result: composition,
    loading: loadingComposition,
    error: compositionError,
  } = useCellCompositionQuery({
    brainRegionId: selectedBrainRegion?.id,
  });

  const retry = useRetryFailedQueries();

  const defaultNode = useCallback(
    (props: RenderNodeProps<TreeNode>) => {
      const annotation = annotations.find((o) => o.id === props.node.id);
      return (
        <Node<TreeNode>
          {...props}
          title={annotation?.alt_label ?? annotation?.definition}
          subtitle={({ node: childNode, props: childProps }) => {
            return (
              <div
                className={classNames(
                  'mr-2',
                  childProps.hasChildren ? 'font-light! hover:font-medium' : ''
                )}
              >
                {renderFloatNumber(
                  densityOrCount === 'count' ? childNode.count : childNode.density
                )}
              </div>
            );
          }}
        />
      );
    },
    [densityOrCount, annotations]
  );

  return match({
    composition,
    isLoading: loadingComposition || loadingAnnotation,
    hasFailed: !!compositionError || !!annotationError,
  })
    .with({ isLoading: true }, () => (
      <PanelState
        hasRows
        status={PanelStatus.Loading}
        title="Counting neurons"
        description="Gathering the cell types of this region."
      />
    ))
    .with({ hasFailed: true }, () => (
      <PanelState
        hasRows
        status={PanelStatus.Failed}
        title="The neuron counts did not arrive"
        description="The 3D brain still works. Try again in a moment."
        onRetry={retry}
      />
    ))
    .with({ composition: { neurons: [] } }, () => (
      <PanelState
        hasRows
        status={PanelStatus.Empty}
        title="No neurons counted here"
        description="This region has no counts yet. Pick another one to see its cell types."
      />
    ))
    .with({ composition: P.select() }, (testComposition) => (
      <div className="relative flex h-90percent w-full flex-col gap-2">
        <h2
          className="sticky top-0 flex justify-between text-lg font-bold text-(--brain-ink)"
          data-testid="total-count-or-density"
        >
          <span className="justify-self-start">Neurons [{metricToUnit[densityOrCount]}]</span>
          <small className="text-base font-normal text-(--brain-ink)/75">
            ~ {getMetric(testComposition.totalComposition.neuron, densityOrCount)}
          </small>
        </h2>

        <DensityOrCountToggle
          densityOrCount={densityOrCount}
          selectDensityOrCount={(v) => setDensityOrCount(v)}
        />
        <div
          id="cell-composition-tree-container"
          data-testid="cell-composition-tree-container"
          className={cn(
            'white-scrollbar border-(--brain-ink)/20 mt-2 h-full overflow-y-auto',
            'rounded-md border bg-(--brain-ink)/2 p-4 backdrop-blur-md'
          )}
        >
          <h6 className="text-(--brain-accent) px-1.5 text-sm font-normal">M-TYPES</h6>
          <Tree<TreeNode>
            dataKey="cell-composition-tree-container"
            data={testComposition.neurons as Array<TreeNode>}
            selectedNode={null}
            renderNode={defaultNode}
            indentation={{ h: false, v: false, size: 10 }}
            separator={false}
          />
        </div>
      </div>
    ))
    .otherwise(() => null);
}
