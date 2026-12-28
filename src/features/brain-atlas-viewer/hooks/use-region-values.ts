import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import { config } from '@/config';
import { getRegionMeasures } from '@/features/brain-atlas-viewer/brain-atlas-viewer-gltf/services/services';
import {
  listRegions,
  recolor,
  regionValues,
  toRegionNode,
} from '@/features/brain-atlas-viewer/helpers';
import { useBrainLook } from '@/features/brain-atlas-viewer/hooks/use-brain-look';
import { useStoredBrain } from '@/features/brain-atlas-viewer/hooks/use-brain-pack';
import { measuresOf, toStoredTree } from '@/features/brain-atlas-viewer/load/pack-file';
import { useCellCompositionSummaryQuery } from '@/features/cell-composition/context';
import { neuronDensities } from '@/features/cell-composition/helpers';
import { keyBuilderAtlas } from '@/ui/use-query-keys/atlas';

import type { IBrainRegionHierarchy } from '@/api/entitycore/types/entities/brain-region';
import type { TBrainOrigin } from '@/features/brain-atlas-viewer/types';

export function useRegionValues({
  origin,
  root,
  withNeurons,
}: {
  origin: TBrainOrigin | null;
  root: IBrainRegionHierarchy | null;
  withNeurons: boolean;
}) {
  const { atlasId, stored = null } = origin ?? {};
  const queryClient = useQueryClient();
  const { toColor } = useBrainLook();
  const hasNeurons = withNeurons && atlasId === config.MOUSE_ATLAS__ID;
  const brain = useStoredBrain(stored);
  const { data: serverMeasures, isLoading: isMeasuring } = useQuery({
    queryKey: keyBuilderAtlas.measures(atlasId ?? ''),
    queryFn: () => getRegionMeasures({ atlasId: atlasId ?? '', queryClient }),
    enabled: !!atlasId,
    staleTime: Infinity,
  });
  const { result: composition, loading: isCounting } = useCellCompositionSummaryQuery({
    enabled: hasNeurons,
  });

  const measures = useMemo(
    () => (brain ? measuresOf(brain) : serverMeasures),
    [brain, serverMeasures]
  );
  const tree = useMemo(
    () => root && recolor(brain ? toStoredTree(root, brain) : toRegionNode(root), toColor),
    [root, brain, toColor]
  );
  const regions = useMemo(() => (tree ? listRegions(tree, measures) : []), [tree, measures]);
  const shapeless = useMemo(
    () => new Set(regions.filter(({ hasShape }) => !hasShape).map(({ id }) => id)),
    [regions]
  );
  const values = useMemo(() => {
    if (!tree || !measures) return null;
    return regionValues(
      tree,
      new Map([...measures].map(([id, { volume }]) => [id, volume])),
      hasNeurons && composition ? neuronDensities(composition) : undefined
    );
  }, [tree, measures, hasNeurons, composition]);

  return {
    tree,
    regions,
    shapeless,
    values,
    isMeasuring,
    hasNeurons,
    isCountingNeurons: isMeasuring || (hasNeurons && !!isCounting),
  };
}
