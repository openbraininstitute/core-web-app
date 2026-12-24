'use client';

import { MotionConfig, motion } from 'motion/react';
import { useEffect } from 'react';

import { RegionMetric, WHOLE_BRAIN_COLOR } from '@/features/brain-atlas-viewer/constants';
import { ancestorsOf, findRegion, formatRegionValue } from '@/features/brain-atlas-viewer/helpers';
import { useRegionValues } from '@/features/brain-atlas-viewer/hooks/use-region-values';
import { useBrainRegionRootHierarchyQuery } from '@/features/brain-region-hierarchy/context';
import { useWorkspaceHierarchyRegistry } from '@/features/brain-region-hierarchy/hooks';
import { RegionData } from '@/features/region-world/components/region-data';
import { RegionHeader } from '@/features/region-world/components/region-header';
import { RegionStarts } from '@/features/region-world/components/region-starts';
import { useRegionData } from '@/features/region-world/hooks/use-region-data';
import { cn } from '@/utils/css-class';
import { formatCompactNumber } from '@/utils/format';

import type { IRegionNode, IRegionValues } from '@/features/brain-atlas-viewer/types';

const EASE = [0.19, 1, 0.22, 1] as const;

const panel = {
  hidden: { opacity: 0, x: 24 },
  shown: { opacity: 1, x: 0, transition: { duration: 0.45, ease: EASE } },
  gone: { opacity: 0, x: 24, transition: { duration: 0.2, ease: 'easeOut' } },
} as const;

const list = { shown: { transition: { staggerChildren: 0.05 } } };

const item = {
  hidden: { opacity: 0, y: 8 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.35, ease: EASE } },
} as const;

function factsOf(region: IRegionNode, values: IRegionValues | null) {
  const share = values?.shares.get(region.id);
  const neurons = values?.neurons.get(region.id);
  const density = values?.densities.get(region.id);
  return [
    share && { label: 'of the brain', value: formatRegionValue(RegionMetric.Volume, share) },
    neurons && { label: 'neurons', value: formatCompactNumber(neurons, 'en-US', 1) },
    density && {
      label: 'neurons per mm³',
      value: formatCompactNumber(density, 'en-US', 1),
    },
    region.children.length > 0 && {
      label: region.children.length === 1 ? 'region inside' : 'regions inside',
      value: String(region.children.length),
    },
  ].filter((fact) => !!fact);
}

function RegionContent({
  region,
  hierarchyId,
  path,
  values,
  onLeave,
  onTravel,
}: {
  region: IRegionNode;
  hierarchyId: string;
  path: IRegionNode[];
  values: IRegionValues | null;
  onLeave: () => void;
  onTravel: (regionId: string) => void;
}) {
  const groups = useRegionData({ regionId: region.id, hierarchyId });
  return (
    <motion.div
      variants={list}
      initial="hidden"
      animate="shown"
      className="flex flex-col gap-9 px-6 py-6 lg:pl-16 lg:pr-8"
    >
      <motion.div variants={item}>
        <RegionHeader
          region={region}
          path={path}
          facts={factsOf(region, values)}
          onLeave={onLeave}
          onTravel={({ id }) => onTravel(id)}
        />
      </motion.div>
      <motion.div variants={item}>
        <RegionData regionId={region.id} groups={groups} />
      </motion.div>
      <motion.div variants={item}>
        <RegionStarts regionId={region.id} />
      </motion.div>
    </motion.div>
  );
}

export function RegionWorld({
  atlasId,
  onLeave,
  className,
}: {
  atlasId?: string;
  onLeave: () => void;
  className?: string;
}) {
  const {
    result: { root, options, workspaceHierarchyId },
  } = useBrainRegionRootHierarchyQuery();
  const { selectedBrainRegion, changeBrainRegion } = useWorkspaceHierarchyRegistry();
  const { tree, values } = useRegionValues({
    origin: atlasId ? { atlasId } : null,
    root,
    withNeurons: true,
  });
  const region =
    tree && ((selectedBrainRegion && findRegion(tree, selectedBrainRegion.id)) || tree);

  const accent = region && region === tree ? WHOLE_BRAIN_COLOR : region?.color;

  useEffect(() => {
    const leaveOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) onLeave();
    };
    window.addEventListener('keydown', leaveOnEscape);
    return () => window.removeEventListener('keydown', leaveOnEscape);
  }, [onLeave]);

  const travel = (regionId: string) => {
    const target = options.find(({ value }) => value === regionId)?.data;
    if (target) changeBrainRegion(target);
  };

  return (
    <MotionConfig reducedMotion="user">
      <motion.section
        data-testid="region-world"
        aria-label={region ? `Everything in ${region.name}` : undefined}
        variants={panel}
        initial="hidden"
        animate="shown"
        exit="gone"
        className={cn('@container/world overflow-y-auto overscroll-contain', className)}
        style={{
          backgroundImage: accent
            ? `linear-gradient(var(--world-way), transparent, color-mix(in oklab, ${accent} var(--brain-tint), var(--brain-pane)) var(--world-fade))`
            : undefined,
        }}
      >
        {tree && region && (
          <RegionContent
            key={region.id}
            region={region}
            hierarchyId={workspaceHierarchyId}
            path={ancestorsOf(tree, region.id)}
            values={values}
            onLeave={onLeave}
            onTravel={travel}
          />
        )}
      </motion.section>
    </MotionConfig>
  );
}
