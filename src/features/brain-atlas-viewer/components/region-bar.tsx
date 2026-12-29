import { ArrowRightOutlined, CloseOutlined } from '@ant-design/icons';
import { match } from 'ts-pattern';

import { ANATOMY_ONLY, WHOLE_BRAIN_COLOR } from '@/features/brain-atlas-viewer/constants';
import { Button } from '@/ui/molecules/button';

import type { Ref } from 'react';
import type { IBrainPart } from '@/features/brain-atlas-viewer/types';

interface IRegionBarProps {
  region: IBrainPart;
  exploreRef: Ref<HTMLButtonElement>;
  onLeave?: () => void;
  onExplore: () => void;
  isAnatomyOnly?: boolean;
}

export function RegionBar({
  region,
  exploreRef,
  onLeave,
  onExplore,
  isAnatomyOnly,
}: IRegionBarProps) {
  return (
    <div
      key={region.id}
      data-testid="brain-region-bar"
      className="flex max-w-full items-center gap-2 rounded-full border border-(--brain-ink)/20 bg-(--brain-pane)/80 p-1.5 text-(--brain-ink) backdrop-blur-md transition-[opacity,translate] duration-300 ease-out-expo starting:translate-y-2 starting:opacity-0"
    >
      {onLeave && (
        <Button
          type="button"
          rounded
          variant="icon"
          size="sm"
          aria-label="Back to the whole brain"
          title="Back to the whole brain"
          className="hover:bg-(--brain-ink)/15 focus-visible:ring-(--brain-accent)/60"
          onClick={onLeave}
        >
          <CloseOutlined />
        </Button>
      )}
      <span
        aria-hidden
        className="ml-2 size-2.5 shrink-0 rounded-full"
        style={{ backgroundColor: onLeave ? region.color : WHOLE_BRAIN_COLOR }}
      />
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-medium">
          {onLeave ? region.name : 'Whole brain'}
        </span>
        {onLeave && isAnatomyOnly && (
          <span className="text-xs leading-snug text-(--brain-ink)/75">
            {ANATOMY_ONLY}. Data is linked to the whole brain.
          </span>
        )}
      </span>
      <Button
        ref={exploreRef}
        type="button"
        rounded
        variant="outline"
        size="sm"
        data-testid="brain-region-explore"
        className="ml-1 border-transparent bg-(--brain-ink) text-(--brain-pane) hover:bg-(--brain-ink)/85 hover:text-(--brain-pane)"
        onClick={onExplore}
      >
        {match({ isWhole: !onLeave, isAnatomyOnly })
          .with({ isWhole: true }, () => 'Explore')
          .with({ isAnatomyOnly: true }, () => 'Explore whole brain')
          .otherwise(() => 'Explore region')}
        <ArrowRightOutlined />
      </Button>
    </div>
  );
}
