'use client';

import { CloseOutlined } from '@ant-design/icons';
import { isNil } from 'es-toolkit';
import { MotionConfig, motion } from 'motion/react';
import { useEffect } from 'react';

import { MENU_TRIGGER } from '@/features/brain-atlas-viewer/components/glass-menu';
import { RegionMetric, WHOLE_BRAIN_COLOR } from '@/features/brain-atlas-viewer/constants';
import { ancestorsOf, findRegion, formatRegionValue } from '@/features/brain-atlas-viewer/helpers';
import { useRegionValues } from '@/features/brain-atlas-viewer/hooks/use-region-values';
import { useBrainRegionRootHierarchyQuery } from '@/features/brain-region-hierarchy/context';
import { useWorkspaceHierarchyRegistry } from '@/features/brain-region-hierarchy/hooks';
import { NoData } from '@/features/region-world/components/no-data';
import { RegionData } from '@/features/region-world/components/region-data';
import { RegionHeader } from '@/features/region-world/components/region-header';
import { RegionStarts } from '@/features/region-world/components/region-starts';
import { Place } from '@/features/region-world/constants';
import { hasNoData, isAllCounted } from '@/features/region-world/helpers';
import { useRegionData } from '@/features/region-world/hooks/use-region-data';
import { Button } from '@/ui/molecules/button';
import { cn } from '@/utils/css-class';
import { formatCompactNumber } from '@/utils/format';

import type { IRegionNode } from '@/features/brain-atlas-viewer/types';
import type { IRegionFact } from '@/features/region-world/types';

const WHOLE_BRAIN_NOTE =
  'Data for this species is linked to the whole brain, not to single regions.';

const EASE = [0.19, 1, 0.22, 1] as const;

const panel = {
  hidden: { opacity: 0, x: 24 },
  shown: { opacity: 1, x: 0, transition: { duration: 0.45, ease: EASE } },
  gone: { opacity: 0, x: 24, transition: { duration: 0.2, ease: 'easeOut' } },
} as const;

const list = { shown: { transition: { staggerChildren: 0.05 } } };

const item = {
  hidden: { opacity: 0 },
  shown: { opacity: 1, transition: { duration: 0.35, ease: EASE } },
} as const;

type TRegionValues = ReturnType<typeof useRegionValues>;

const shownValue = (
  value: number | undefined,
  isLoading: boolean,
  format: (n: number) => string
) => {
  if (isNil(value)) return isLoading ? undefined : null;
  return format(value);
};

const compact = (value: number) => formatCompactNumber(value, 'en-US', 1);

function factsOf(
  region: IRegionNode,
  hasAtlas: boolean,
  { values, isMeasuring, hasNeurons, isCountingNeurons }: TRegionValues
): IRegionFact[] {
  const inside = region.children.length;
  return [
    hasAtlas && {
      label: 'of the brain',
      value: shownValue(values?.shares.get(region.id), isMeasuring, (share) =>
        formatRegionValue(RegionMetric.Volume, share)
      ),
    },
    hasNeurons && {
      label: 'neurons',
      value: shownValue(values?.neurons.get(region.id), isCountingNeurons, compact),
    },
    hasNeurons && {
      label: 'neurons per mm³',
      value: shownValue(values?.densities.get(region.id), isCountingNeurons, compact),
    },
    inside > 0 && {
      label: inside === 1 ? 'region inside' : 'regions inside',
      value: String(inside),
    },
  ].filter((fact) => !!fact);
}

function RegionContent({
  region,
  hierarchyId,
  path,
  facts,
  taxonomyId,
  onTravel,
}: {
  region: IRegionNode;
  hierarchyId: string;
  path: IRegionNode[];
  facts: IRegionFact[];
  taxonomyId?: string;
  onTravel: (regionId: string) => void;
}) {
  const groups = useRegionData({ regionId: region.id, hierarchyId });
  const place = path.length > 0 ? Place.Region : Place.WholeBrain;
  const hasOnlyWhole = path.length === 0 && region.children.length === 0;
  const isSettled = isAllCounted(groups);
  const isEmpty = hasOnlyWhole && hasNoData(groups);
  return (
    <motion.div
      variants={list}
      initial="hidden"
      animate="shown"
      className="flex flex-col gap-9 px-6 pt-5 pb-6 lg:pl-16 lg:pr-8"
    >
      <motion.div variants={item}>
        <RegionHeader
          region={region}
          path={path}
          facts={facts}
          note={hasOnlyWhole ? WHOLE_BRAIN_NOTE : undefined}
          isNoteReady={isSettled && !isEmpty}
          onTravel={({ id }) => onTravel(id)}
        />
      </motion.div>
      {isEmpty ? (
        <motion.div variants={item}>
          <NoData taxonomyId={taxonomyId} />
        </motion.div>
      ) : (
        <>
          <motion.div variants={item}>
            <RegionData regionId={region.id} place={place} groups={groups} />
          </motion.div>
          {isSettled && (
            <motion.div variants={item}>
              <RegionStarts regionId={region.id} hierarchyId={hierarchyId} place={place} />
            </motion.div>
          )}
        </>
      )}
    </motion.div>
  );
}

export function RegionWorld({
  atlasId,
  taxonomyId,
  onLeave,
  className,
}: {
  atlasId?: string;
  taxonomyId?: string;
  onLeave?: () => void;
  className?: string;
}) {
  const {
    result: { root, options, workspaceHierarchyId },
  } = useBrainRegionRootHierarchyQuery();
  const { selectedBrainRegion, changeBrainRegion } = useWorkspaceHierarchyRegistry();
  const regionValues = useRegionValues({
    origin: atlasId ? { atlasId } : null,
    root,
    withNeurons: true,
  });
  const { tree } = regionValues;
  const region =
    tree && ((selectedBrainRegion && findRegion(tree, selectedBrainRegion.id)) || tree);

  const accent = region && region === tree ? WHOLE_BRAIN_COLOR : region?.color;

  useEffect(() => {
    if (!onLeave) return;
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
        className={cn('@container/world flex flex-col', className)}
        style={{
          backgroundImage: accent
            ? `linear-gradient(var(--world-way), transparent, color-mix(in oklab, ${accent} var(--brain-tint), var(--brain-pane)) var(--world-fade))`
            : undefined,
        }}
      >
        {onLeave && (
          <Button
            type="button"
            rounded
            variant="icon"
            data-testid="region-world-leave"
            aria-label="Close the region page"
            className={cn(MENU_TRIGGER, 'absolute top-3 right-3 z-10 w-12.5 px-0 shadow-lg')}
            onClick={onLeave}
          >
            <CloseOutlined />
          </Button>
        )}
        <div className="min-h-0 flex-1 scroll-pt-5 overflow-y-auto overscroll-contain [scrollbar-gutter:stable] [mask-image:linear-gradient(transparent,black_1.25rem)]">
          {tree && region && (
            <RegionContent
              key={region.id}
              region={region}
              hierarchyId={workspaceHierarchyId}
              path={ancestorsOf(tree, region.id)}
              facts={factsOf(region, !!atlasId, regionValues)}
              taxonomyId={taxonomyId}
              onTravel={travel}
            />
          )}
        </div>
      </motion.section>
    </MotionConfig>
  );
}
