'use client';

import { usePathname } from 'next/navigation';
import { useState } from 'react';

import { BrainRegionHierarchy } from '@/features/brain-region-hierarchy';
import {
  ExploreLeftMenuContext,
  RegionBanner,
  SpeciesBanner,
  type TExploreLeftMenuContext,
} from '@/features/brain-region-hierarchy/components/region-banner';
import { CARD_EDGE_CLASS } from '@/features/data-grid/react/molecules-theme';
import { useDataNav } from '@/ui/segments/explore/data-nav-context';
import { EntityLinkCount } from '@/ui/segments/explore/entity-link-count';
import { getEntityTypeFromUrlOnEntityScope } from '@/ui/segments/explore/helpers';
import { MiniAtlas } from '@/ui/segments/explore/mini-atlas';
import { UploadDataButton } from '@/ui/segments/explore/upload-data-button';
import { cn } from '@/utils/css-class';

const ALONE = {
  container: 'ml-0 px-1 w-full pb-1',
  selector: `border-transparent bg-white ${CARD_EDGE_CLASS}`,
};
/** In one row with the controls over the brain. */
const BESIDE_BRAIN = { ...ALONE, container: cn(ALONE.container, 'pt-3') };
const IN_CARD = {
  container: 'ml-0 w-full',
  selector:
    'border-primary-9/20 bg-white hover:border-primary-9/40 has-focus-visible:border-primary-7',
};

/** The menu of a host with no brain on its page, so the regions open in the menu itself. */
function MenuWithRegions() {
  const [view, setView] = useState<TExploreLeftMenuContext>(ExploreLeftMenuContext.DataGroup);
  return (
    <>
      <RegionBanner view={view} onSwitchView={setView} classNames={ALONE} />
      {view === ExploreLeftMenuContext.BrainRegionHierarchy ? (
        <div className="min-h-0 flex-1 px-1 pt-2">
          <BrainRegionHierarchy onChoose={() => setView(ExploreLeftMenuContext.DataGroup)} />
        </div>
      ) : (
        <>
          <EntityLinkCount />
          <UploadDataButton className="shrink-0 px-1 pt-2" />
        </>
      )}
    </>
  );
}

type TMenuProps = {
  isChoosingRegion?: boolean;
  onChoosingRegionChange?: (isChoosing: boolean) => void;
};

function DataMenu({ isChoosingRegion = false, onChoosingRegionChange }: TMenuProps) {
  const isTableShowing = !!getEntityTypeFromUrlOnEntityScope(usePathname());
  return (
    <>
      {isTableShowing ? (
        <MiniAtlas
          isChoosingRegion={isChoosingRegion}
          onChoosingRegionChange={onChoosingRegionChange}
        >
          {(inCard) => <SpeciesBanner classNames={inCard ? IN_CARD : ALONE} />}
        </MiniAtlas>
      ) : (
        <SpeciesBanner classNames={BESIDE_BRAIN} />
      )}
      <div
        inert={isChoosingRegion}
        data-testid="data-types"
        className={cn(
          'flex min-h-0 basis-0 flex-col transition-[flex-grow,opacity,visibility] duration-300 ease-out-expo motion-reduce:transition-none',
          isChoosingRegion ? 'invisible grow-0 overflow-clip opacity-0' : 'grow'
        )}
      >
        <EntityLinkCount />
      </div>
      {!isTableShowing && <UploadDataButton className="shrink-0 px-1 pt-2" />}
    </>
  );
}

export function EntityLeftMenu(props: TMenuProps) {
  const nav = useDataNav();
  return (
    <div
      className="flex h-full flex-col overflow-x-clip"
      data-testid="data-entity-left-menu"
      id="data-entity-left-menu"
    >
      {nav ? <MenuWithRegions /> : <DataMenu {...props} />}
    </div>
  );
}
