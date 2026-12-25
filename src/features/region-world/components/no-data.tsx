'use client';

import { RiArrowRightUpLine } from '@remixicon/react';
import { isNotNil } from 'es-toolkit';

import { useRegionWorld } from '@/features/brain-atlas-viewer/hooks/use-region-world';
import { useBrainRegionRootHierarchyQuery } from '@/features/brain-region-hierarchy/context';
import { useWorkspaceHierarchyRegistry } from '@/features/brain-region-hierarchy/hooks';
import { useParentHierarchies } from '@/features/brain-region-hierarchy/hooks/use-brain-region-species';
import { CARD } from '@/features/region-world/constants';
import { isCounted, totalOf } from '@/features/region-world/helpers';
import { useRegionData } from '@/features/region-world/hooks/use-region-data';
import { Button } from '@/ui/molecules/button';
import { Skeleton } from '@/ui/molecules/skeleton';
import { cn } from '@/utils/css-class';
import { formatCount } from '@/utils/format';

import type { IHierarchyWithSpecies } from '@/features/brain-region-hierarchy/types';
import type { IRegionDataGroup } from '@/features/region-world/types';

function GroupTotal({ title, types }: IRegionDataGroup) {
  const isKnown = types.every(({ count }) => isNotNil(count));
  return (
    <span className="flex flex-col">
      <span className="text-2xl font-semibold tabular-nums">
        {types.every(isCounted) ? (
          (isKnown && formatCount(totalOf(types))) || '–'
        ) : (
          <Skeleton as="span" className="my-1.5 block h-5 w-12 bg-neutral-1" />
        )}
      </span>
      <span className="text-sm font-normal text-primary-9/75">{title}</span>
    </span>
  );
}

function ParentData({ hierarchy, rootId }: { hierarchy: IHierarchyWithSpecies; rootId: string }) {
  const groups = useRegionData({ regionId: rootId, hierarchyId: hierarchy.id });
  const { changeBulkStoreHierarchySpecies } = useWorkspaceHierarchyRegistry();
  const world = useRegionWorld();

  return (
    <Button
      type="button"
      variant="icon"
      data-testid={`parent-data-${hierarchy.species.taxonomyId}`}
      onClick={() => {
        world.open();
        void changeBulkStoreHierarchySpecies(hierarchy.id);
      }}
      className={cn(
        CARD,
        'group h-auto w-full flex-col items-stretch gap-3 px-5 py-4 text-left whitespace-normal transition-colors duration-200 hover:bg-primary-0 focus-visible:bg-primary-0'
      )}
    >
      <span className="flex items-center justify-between text-base font-semibold">
        {hierarchy.species.displayName} data
        <span className="grid size-9 shrink-0 place-items-center rounded-full border border-neutral-2 bg-white transition duration-200 ease-out-expo group-hover:border-primary-4 group-hover:shadow-lift-hover group-focus-visible:border-primary-4 group-focus-visible:shadow-lift-hover motion-safe:group-hover:scale-110 motion-safe:group-focus-visible:scale-110">
          <RiArrowRightUpLine className="size-5" />
        </span>
      </span>
      <span className="grid grid-cols-3 gap-4">
        {groups.map((group) => (
          <GroupTotal {...group} key={group.key} />
        ))}
      </span>
    </Button>
  );
}

function Parent({ hierarchy }: { hierarchy: IHierarchyWithSpecies }) {
  const {
    result: { root },
  } = useBrainRegionRootHierarchyQuery({ hId: hierarchy.id });
  return root && <ParentData hierarchy={hierarchy} rootId={root.id} />;
}

export function NoData({ taxonomyId }: { taxonomyId?: string }) {
  const parents = useParentHierarchies(taxonomyId);

  return (
    <section
      aria-labelledby="region-world-no-data"
      data-testid="region-world-no-data"
      className="flex flex-col gap-4 text-(--brain-ink)"
    >
      <div>
        <h2 id="region-world-no-data" className="text-xl font-semibold">
          No data for this species yet
        </h2>
        {parents.length > 0 && (
          <p className="mt-1 text-base text-pretty text-(--brain-ink)/80">
            You can explore the data of the species it combines.
          </p>
        )}
      </div>
      {parents.map((hierarchy) => (
        <Parent key={hierarchy.id} hierarchy={hierarchy} />
      ))}
    </section>
  );
}
