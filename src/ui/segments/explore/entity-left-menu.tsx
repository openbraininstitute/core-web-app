'use client';

import { usePathname } from 'next/navigation';
import { match } from 'ts-pattern';

import { SpeciesBanner } from '@/features/brain-region-hierarchy/components/region-banner';
import { CARD_EDGE_CLASS } from '@/features/data-grid/react/molecules-theme';
import { useDataNav } from '@/ui/segments/explore/data-nav-context';
import { EntityLinkCount } from '@/ui/segments/explore/entity-link-count';
import { getEntityTypeFromUrlOnEntityScope } from '@/ui/segments/explore/helpers';
import { MiniAtlas } from '@/ui/segments/explore/mini-atlas';
import { type IRegionCardProps, RegionCard } from '@/ui/segments/explore/region-card';
import { UploadDataButton } from '@/ui/segments/explore/upload-data-button';
import { cn } from '@/utils/css-class';

/** In one row with the controls over the brain. */
const BESIDE_BRAIN = {
  container: 'ml-0 w-full px-1 pt-3 pb-1',
  selector: cn('border-transparent bg-white', CARD_EDGE_CLASS),
};

export function EntityLeftMenu(props: IRegionCardProps) {
  const isPicker = !!useDataNav();
  const isTable = !!getEntityTypeFromUrlOnEntityScope(usePathname());
  const { isChoosingRegion = false } = props;
  return (
    <div
      className="flex h-full flex-col overflow-x-clip"
      data-testid="data-entity-left-menu"
      id="data-entity-left-menu"
    >
      {match({ isPicker, isTable })
        .with({ isPicker: true }, () => <RegionCard {...props} />)
        .with({ isTable: true }, () => <MiniAtlas {...props} />)
        .otherwise(() => (
          <SpeciesBanner classNames={BESIDE_BRAIN} />
        ))}
      <div
        inert={isChoosingRegion}
        data-testid="data-types"
        className={cn(
          'flex min-h-0 basis-0 flex-col transition-[flex-grow,opacity,visibility] duration-300 ease-out-expo motion-reduce:transition-none',
          isChoosingRegion ? 'invisible grow-0 overflow-clip opacity-0' : 'grow'
        )}
      >
        <EntityLinkCount />
        {(isPicker || !isTable) && <UploadDataButton className="shrink-0 px-1 pt-2" />}
      </div>
    </div>
  );
}
