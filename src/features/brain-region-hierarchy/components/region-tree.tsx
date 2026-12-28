import { RiArrowRightSLine } from '@remixicon/react';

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
  const match = found?.matches.get(region.id);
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
      data-match={!!match || undefined}
    >
      <div
        data-row
        className={cn(
          'flex min-h-(--branch-row) items-start rounded-[calc(var(--branch-row)/2)] bg-(--brain-pane) pr-1 text-(--brain-ink) shadow-xs transition-colors duration-100',
          isSelected
            ? 'bg-(--brain-ink) text-(--brain-pane)'
            : 'hover:bg-[color-mix(in_oklab,var(--brain-ink)_6%,var(--brain-pane))]',
          isActive &&
            !isSelected &&
            'bg-[color-mix(in_oklab,var(--brain-ink)_12%,var(--brain-pane))] hover:bg-[color-mix(in_oklab,var(--brain-ink)_12%,var(--brain-pane))]'
        )}
      >
        <Button
          type="button"
          variant="icon"
          tabIndex={-1}
          title={isShapeless ? `${name}. ${NO_SHAPE}` : name}
          onPointerMove={() => onPoint(region.id)}
          onClick={() => onChoose(region)}
          className="h-auto min-h-(--branch-row) min-w-0 flex-1 items-baseline justify-start gap-2.5 rounded-[inherit] px-3 py-[calc((var(--branch-row)-1.375em)/2)] text-left whitespace-normal"
        >
          <span
            aria-hidden
            className={cn('size-2.5 shrink-0 rounded-full', isShapeless && 'opacity-40')}
            style={{ backgroundColor: region.color }}
          />
          <span
            className={cn(
              'min-w-0 text-sm leading-snug text-pretty wrap-anywhere',
              found && !match ? 'font-normal opacity-75' : 'font-semibold',
              isShapeless && 'opacity-75'
            )}
          >
            <Marked text={name} ranges={match?.name} />
          </span>
          {region.acronym !== region.name && region.acronym.length <= LONGEST_ACRONYM && (
            <span className="ml-auto shrink-0 pl-2 text-xs font-normal opacity-75">
              <Marked text={region.acronym} ranges={match?.acronym} />
            </span>
          )}
        </Button>
        {hasChildren && (
          <Button
            type="button"
            variant="icon"
            tabIndex={-1}
            aria-label={isExpanded ? `Close ${name}` : `Open ${name}`}
            onClick={() => onToggle(region.id)}
            className="mt-1 size-7 rounded-full p-0! hover:bg-current/10"
          >
            <RiArrowRightSLine
              className={cn(
                'size-5 transition-transform duration-200 ease-out-expo motion-reduce:transition-none',
                isExpanded && 'rotate-90'
              )}
            />
          </Button>
        )}
      </div>
      {isExpanded && (
        // biome-ignore lint/a11y/useSemanticElements: a tree's nested list is a group
        <ul
          role="group"
          className="flex flex-col gap-(--branch-gap) pt-(--branch-gap) pl-[calc(var(--branch-indent)+0.5rem)]"
        >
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
      className="[--branch-gap:--spacing(1)] [--branch-indent:--spacing(2.5)] [--branch-line:color-mix(in_oklab,var(--brain-ink)_25%,var(--brain-pane))] [--branch-row:--spacing(9)]"
    >
      <RegionBranch {...props} region={props.root} level={1} />
    </div>
  );
}
