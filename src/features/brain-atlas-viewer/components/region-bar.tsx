import { ArrowRightOutlined, CloseOutlined } from '@ant-design/icons';

import { WHOLE_BRAIN_COLOR } from '@/features/brain-atlas-viewer/constants';
import { Button } from '@/ui/molecules/button';

import type { IBrainPart } from '@/features/brain-atlas-viewer/types';

export interface IRegionBarProps {
  region: IBrainPart;
  /** Goes back to the whole brain; missing when it is already shown. */
  onLeave?: () => void;
  onExplore: () => void;
  /** The region has no data of its own, so the whole brain's data opens. */
  exploresWhole?: boolean;
}

/** Names the region the brain shows and opens its world. */
export function RegionBar({ region, onLeave, onExplore, exploresWhole }: IRegionBarProps) {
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
      <span className="min-w-0 truncate text-sm font-medium">
        {onLeave ? region.name : 'Whole brain'}
      </span>
      <Button
        type="button"
        rounded
        variant="outline"
        size="sm"
        data-testid="brain-region-explore"
        className="ml-1 border-transparent bg-(--brain-ink) text-(--brain-pane) hover:bg-(--brain-ink)/85 hover:text-(--brain-pane)"
        onClick={onExplore}
      >
        {onLeave && (exploresWhole ? 'Explore whole brain' : 'Explore region')}
        {!onLeave && 'Explore'}
        <ArrowRightOutlined />
      </Button>
    </div>
  );
}
