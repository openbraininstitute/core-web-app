import { RiArrowRightSLine } from '@remixicon/react';
import { match } from 'ts-pattern';

import { normalizeBrainRegionName } from '@/features/brain-region-hierarchy/helpers';
import { childrenShown, regionRowId } from '@/features/brain-region-hierarchy/region-tree';
import { Button } from '@/ui/molecules/button';
import { TreeBranch } from '@/ui/molecules/tree-branch';
import { cn } from '@/utils/css-class';
import { markRanges } from '@/utils/mark-ranges';

import type { RangeTuple } from 'fuse.js';
import type { IRegionsFound, ITreeRegion } from '@/features/brain-region-hierarchy/types';

const NO_SHAPE = 'No 3D shape in this atlas';
const LONGEST_ACRONYM = 10;

interface IRegionTreeProps {
  id: string;
  root: ITreeRegion;
  found: IRegionsFound | null;
  shapeless: ReadonlySet<string>;
  selectedId?: string;
  activeId?: string;
  isOpen: (regionId: string) => boolean;
  onToggle: (regionId: string) => void;
  onPoint: (regionId: string) => void;
  onChoose: (region: ITreeRegion) => void;
}

function Marked({ text, ranges = [] }: { text: string; ranges?: RangeTuple[] }) {
  return markRanges(text, ranges).map(({ part, at, hit }) =>
    hit ? (
      <mark key={at} className="rounded-xs bg-primary-3/50 text-current">
        {part}
      </mark>
    ) : (
      <span key={at}>{part}</span>
    )
  );
}

function RegionBranch({
  region,
  level,
  ...tree
}: IRegionTreeProps & { region: ITreeRegion; level: number }) {
  const { id, found, shapeless, selectedId, activeId, isOpen, onToggle, onPoint, onChoose } = tree;
  const name = normalizeBrainRegionName(region.name);
  const hit = found?.matches.get(region.id);
  const isSelected = region.id === selectedId;
  const isActive = region.id === activeId;
  const hasChildren = region.children.length > 0;
  const isExpanded = hasChildren && isOpen(region.id);
  const isShapeless = shapeless.has(region.id);
  const Branch = level > 1 ? TreeBranch : 'div';

  return (
    <Branch
      id={regionRowId(id, region.id)}
      role="treeitem"
      aria-label={name}
      aria-level={level}
      aria-selected={isSelected}
      aria-expanded={hasChildren ? isExpanded : undefined}
      data-testid={`region-tree-item-${region.id}`}
      data-match={!!hit || undefined}
    >
      <div data-row className="relative flex min-h-(--branch-row) items-start text-(--brain-ink)">
        {isExpanded && (
          <span
            aria-hidden
            className="pointer-events-none absolute top-[calc((var(--branch-row)+var(--branch-dot))/2+2px)] bottom-0 left-[calc(var(--branch-dot)/2)] border-l border-(--branch-line)"
          />
        )}
        <Button
          type="button"
          variant="icon"
          tabIndex={-1}
          title={isShapeless ? `${name}. ${NO_SHAPE}` : name}
          onPointerMove={() => onPoint(region.id)}
          onClick={() => onChoose(region)}
          className="group/region h-auto min-w-0 flex-1 items-start justify-start gap-1 rounded-none p-0 text-left whitespace-normal"
        >
          <span
            aria-hidden
            className={cn(
              'mt-[calc((var(--branch-row)-var(--branch-dot))/2)] size-(--branch-dot) shrink-0 rounded-full inset-ring inset-ring-(--brain-ink)/15',
              isShapeless && 'opacity-40'
            )}
            style={{ backgroundColor: region.color }}
          />
          <span
            className={cn(
              'min-w-0 flex-1 rounded-md px-1.5 py-[calc((var(--branch-row)-1.375em)/2)] text-sm leading-snug transition-colors duration-100',
              'group-hover/region:bg-(--brain-ink)/6',
              isSelected && 'bg-(--brain-ink)/8 group-hover/region:bg-(--brain-ink)/8',
              isActive && 'bg-(--brain-ink)/14 group-hover/region:bg-(--brain-ink)/14'
            )}
          >
            <span
              className={cn(
                'block text-pretty wrap-anywhere',
                match({ isSelected, isOnTheWay: !!found && !hit })
                  .with({ isSelected: true }, () => 'font-bold')
                  .with({ isOnTheWay: true }, () => 'font-normal opacity-75')
                  .otherwise(() => 'font-medium'),
                isShapeless && 'opacity-75'
              )}
            >
              <Marked text={name} ranges={hit?.name} />
              {region.acronym !== region.name && region.acronym.length <= LONGEST_ACRONYM && (
                <span className="ml-2 text-xs font-normal whitespace-nowrap opacity-75">
                  <Marked text={region.acronym} ranges={hit?.acronym} />
                </span>
              )}
            </span>
          </span>
        </Button>
        {hasChildren && (
          <Button
            type="button"
            variant="icon"
            tabIndex={-1}
            aria-label={isExpanded ? `Close ${name}` : `Open ${name}`}
            onClick={() => onToggle(region.id)}
            className="mt-[calc((var(--branch-row)-1.5rem)/2)] ml-0.5 size-6 rounded-full p-0! hover:bg-current/10"
          >
            <RiArrowRightSLine
              className={cn(
                'size-4.5 transition-transform duration-200 ease-out-expo motion-reduce:transition-none',
                isExpanded && 'rotate-90'
              )}
            />
          </Button>
        )}
      </div>
      {isExpanded && (
        // biome-ignore lint/a11y/useSemanticElements: a tree's nested list is a group
        <ul role="group" className="flex flex-col gap-(--branch-gap) pl-4">
          {childrenShown(region, found).map((child) => (
            <RegionBranch key={child.id} {...tree} region={child} level={level + 1} />
          ))}
        </ul>
      )}
    </Branch>
  );
}

export function RegionTree(props: IRegionTreeProps) {
  return (
    <div
      id={props.id}
      role="tree"
      aria-label="Brain regions"
      data-testid="region-tree"
      className="[--branch-curve:--spacing(1.5)] [--branch-dot:--spacing(2)] [--branch-end:--spacing(0.75)] [--branch-gap:0px] [--branch-indent:--spacing(3)] [--branch-line:color-mix(in_oklab,var(--brain-ink)_35%,var(--brain-pane))] [--branch-row:--spacing(8)]"
    >
      <RegionBranch {...props} region={props.root} level={1} />
    </div>
  );
}
