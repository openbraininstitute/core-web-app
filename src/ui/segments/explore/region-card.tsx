import { BrainRegionHierarchy } from '@/features/brain-region-hierarchy';
import { SpeciesBanner } from '@/features/brain-region-hierarchy/components/region-banner';
import { SPECIES_FIELD_EDGE, TreePlace } from '@/features/brain-region-hierarchy/constants';
import { CARD_EDGE_CLASS } from '@/features/data-grid/react/molecules-theme';
import { cn } from '@/utils/css-class';

import type { ComponentProps, ReactNode } from 'react';

const IN_CARD = { container: 'ml-0 w-full', selector: SPECIES_FIELD_EDGE };

export interface IRegionCardProps {
  /** The card fills the menu, with the brain regions unfolded in it. */
  isChoosingRegion?: boolean;
  onChoosingRegionChange?: (isChoosing: boolean) => void;
}

export function RegionCard({
  children,
  isChoosingRegion = false,
  onChoosingRegionChange,
  onPreview,
}: IRegionCardProps &
  Pick<ComponentProps<typeof BrainRegionHierarchy>, 'onPreview'> & { children?: ReactNode }) {
  return (
    <div
      data-testid="region-card"
      className={cn(
        'mx-1 mb-1 flex shrink-0 flex-col rounded-3xl transition-[flex-grow] duration-300 ease-out-expo motion-reduce:transition-none',
        CARD_EDGE_CLASS,
        isChoosingRegion && 'min-h-0 shrink grow'
      )}
    >
      {children}
      <div className="flex min-h-0 grow flex-col gap-2 rounded-b-3xl bg-white p-2 first:rounded-t-3xl">
        <SpeciesBanner classNames={IN_CARD} />
        <BrainRegionHierarchy
          place={TreePlace.Unfolded}
          onPreview={onPreview}
          onOpenChange={onChoosingRegionChange}
        />
      </div>
    </div>
  );
}
