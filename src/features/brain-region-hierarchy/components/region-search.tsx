'use client';

import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react';
import { match, P } from 'ts-pattern';

import { GLASS_PANEL, WHOLE_BRAIN_COLOR } from '@/features/brain-atlas-viewer/constants';
import { RegionField } from '@/features/brain-region-hierarchy/components/region-field';
import { RegionTree } from '@/features/brain-region-hierarchy/components/region-tree';
import {
  TreePlace,
  type TTreePlace,
  WHOLE_BRAIN,
} from '@/features/brain-region-hierarchy/constants';
import { normalizeBrainRegionName } from '@/features/brain-region-hierarchy/helpers';
import { useRegionPreview } from '@/features/brain-region-hierarchy/hooks/use-region-preview';
import {
  openAtFirst,
  pathTo,
  regionRowId,
  regionsShown,
  searchRegions,
} from '@/features/brain-region-hierarchy/region-tree';
import { Popover, PopoverAnchor, PopoverContent } from '@/ui/molecules/popover';
import { cn } from '@/utils/css-class';

import type { KeyboardEvent } from 'react';
import type { ITreeRegion } from '@/features/brain-region-hierarchy/types';

const VIEW_EDGE = { top: 12, right: 12, bottom: 24, left: 12 };
const SCROLLER =
  'quiet-scrollbar min-h-0 overflow-y-auto overscroll-contain pt-4 pb-5 [--fade-top:--spacing(4)]';

const rowOf = (treeId: string, regionId: string) =>
  document.getElementById(regionRowId(treeId, regionId))?.querySelector('[data-row]');

interface IRegionSearchProps {
  tree: ITreeRegion;
  shapeless: ReadonlySet<string>;
  selectedId?: string;
  onChoose: (regionId: string) => void;
  onPreview?: (regionId: string | null) => void;
  onOpenChange?: (isOpen: boolean) => void;
  isTravelling?: boolean;
  place?: TTreePlace;
  className?: string;
  panelClassName?: string;
}

export function RegionSearch({
  tree,
  shapeless,
  selectedId,
  onChoose,
  onPreview,
  onOpenChange,
  isTravelling = false,
  place = TreePlace.Panel,
  className,
  panelClassName,
}: IRegionSearchProps) {
  const isInline = place === TreePlace.Always;
  const isUnfolding = place === TreePlace.Unfolded;
  const treeId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const unfoldedRef = useRef<HTMLDivElement>(null);
  const [typed, setTyped] = useState<string | null>(null);
  const [isFocused, setIsFocused] = useState(false);
  const [steppedId, setSteppedId] = useState<string | null>(null);
  const [flipped, setFlipped] = useState<ReadonlySet<string>>(new Set());

  const root = useMemo(
    () => ({
      ...tree,
      ...(!isInline && { name: WHOLE_BRAIN, acronym: WHOLE_BRAIN }),
      color: WHOLE_BRAIN_COLOR,
    }),
    [isInline, tree]
  );
  const text = typed ?? '';
  const asked = useDeferredValue(typed);
  const found = useMemo(() => searchRegions(root, asked ?? ''), [root, asked]);
  const atFirst = useMemo(() => openAtFirst(root), [root]);
  const isCleared = asked === '';
  const path = pathTo(root, selectedId) ?? [root];
  const opened = isCleared ? atFirst : new Set([...atFirst, ...path.map(({ id }) => id)]);
  const selectedName = normalizeBrainRegionName(path.at(-1)?.name ?? '');
  const isListed = isInline || isFocused;
  const isOpen = (regionId: string) =>
    (found ? found.open : opened).has(regionId) !== flipped.has(regionId);

  const rows = isListed ? regionsShown(root, found, isOpen) : [];
  const steps = found
    ? rows.filter(({ id }) => found.matches.has(id) || !found.parents.has(id))
    : rows;
  const firstId = match({ found, isCleared })
    .with({ found: P.nonNullable }, ({ found: { best } }) => best)
    .with({ isCleared: true }, () => undefined)
    .otherwise(() => selectedId);
  const activeId = steppedId ?? firstId;
  const isMissing = !!found && found.matches.size === 0;

  const { previewSoon, stopPreview } = useRegionPreview({
    regionId: isListed && activeId !== selectedId ? activeId : undefined,
    shapeless,
    onPreview,
  });

  useEffect(() => {
    if (!isListed) return;
    const topId = (found ? found.best : !isCleared && selectedId) || root.id;
    const center = () => rowOf(treeId, topId)?.scrollIntoView({ block: 'center' });
    const frame = requestAnimationFrame(center);
    const growing = new ResizeObserver(center);
    if (unfoldedRef.current) growing.observe(unfoldedRef.current);
    return () => {
      cancelAnimationFrame(frame);
      growing.disconnect();
    };
  }, [isListed, found, isCleared, selectedId, root.id, treeId]);

  const latestOpenChange = useRef(onOpenChange);
  useEffect(() => {
    latestOpenChange.current = onOpenChange;
  });
  useEffect(() => () => latestOpenChange.current?.(false), []);

  const startOver = () => {
    setTyped(null);
    setSteppedId(null);
    setFlipped(new Set());
  };

  const leave = () => {
    stopPreview();
    onPreview?.(null);
    onOpenChange?.(false);
    setIsFocused(false);
    startOver();
  };

  const close = () => {
    leave();
    inputRef.current?.blur();
  };

  const choose = (regionId?: string) => {
    if (!regionId) return;
    onChoose(regionId);
    close();
  };

  const toggle = (regionId: string) => {
    const next = new Set(flipped);
    if (!next.delete(regionId)) next.add(regionId);
    setFlipped(next);
  };

  const step = (by: number) => {
    const at = steps.findIndex(({ id }) => id === activeId);
    const next = steps.at(at < 0 && by < 0 ? -1 : (at + by) % steps.length);
    if (!next) return;
    setSteppedId(next.id);
    rowOf(treeId, next.id)?.scrollIntoView({ block: 'nearest' });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const active = rows.find(({ id }) => id === activeId);
    const canFlip = (open: boolean) =>
      text === '' && !!active && active.children.length > 0 && isOpen(active.id) !== open;
    match(event.key)
      .with('ArrowDown', 'ArrowUp', (key) => {
        event.preventDefault();
        step(key === 'ArrowDown' ? 1 : -1);
      })
      .with('ArrowRight', 'ArrowLeft', (key) => {
        if (!active || !canFlip(key === 'ArrowRight')) return;
        event.preventDefault();
        toggle(active.id);
      })
      .with('Enter', () => choose(active?.id))
      .with('Escape', () => {
        if (isInline && text === '') return;
        event.stopPropagation();
        event.preventDefault();
        if (isInline) {
          startOver();
          return;
        }
        close();
      })
      .otherwise(() => undefined);
  };

  const box = (
    <RegionField
      inputRef={inputRef}
      treeId={treeId}
      activeRowId={isListed && activeId && !isMissing ? regionRowId(treeId, activeId) : undefined}
      value={isInline ? text : (typed ?? selectedName)}
      place={place}
      isInUse={isFocused}
      isListed={isListed}
      isTravelling={isTravelling}
      className={className}
      onType={(value) => {
        setTyped(value);
        setSteppedId(null);
        setFlipped(new Set());
      }}
      onFocus={() => {
        setIsFocused(true);
        onOpenChange?.(true);
      }}
      onBlur={isInline ? undefined : leave}
      onKeyDown={onKeyDown}
      onClose={close}
    />
  );

  const list = isMissing ? (
    <p className="px-3 py-2 text-sm text-(--brain-ink)/80">No region matches “{asked?.trim()}”.</p>
  ) : (
    <RegionTree
      id={treeId}
      root={root}
      found={found}
      shapeless={shapeless}
      selectedId={selectedId}
      activeId={activeId}
      isOpen={isOpen}
      onToggle={toggle}
      onPoint={previewSoon}
      onChoose={({ id }) => choose(id)}
    />
  );

  if (isInline) {
    return (
      <search
        data-testid="brain-region-search"
        className={cn('flex h-full min-h-0 flex-col gap-3 text-(--brain-ink)', className)}
      >
        {box}
        <div className="secondary-scrollbar min-h-0 flex-1 overflow-y-auto px-1 pb-2">{list}</div>
      </search>
    );
  }

  if (isUnfolding) {
    return (
      <>
        {box}
        {isFocused && (
          <div
            ref={unfoldedRef}
            data-testid="brain-region-search-panel"
            onMouseDown={(event) => event.preventDefault()}
            className={cn(
              SCROLLER,
              'grow basis-0 px-2 text-(--brain-ink)',
              'transition-[opacity,translate] duration-300 ease-out-expo starting:-translate-y-2 starting:opacity-0 motion-reduce:transition-none',
              panelClassName
            )}
          >
            {list}
          </div>
        )}
      </>
    );
  }

  return (
    <Popover open={isFocused}>
      <PopoverAnchor asChild>{box}</PopoverAnchor>
      <PopoverContent
        align="start"
        sideOffset={8}
        collisionPadding={VIEW_EDGE}
        data-testid="brain-region-search-panel"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
        onMouseDown={(event) => event.preventDefault()}
        className={cn(
          GLASS_PANEL,
          'z-[10000] flex max-h-(--radix-popover-content-available-height) w-(--radix-popover-trigger-width) flex-col overflow-hidden p-0 text-(--brain-ink) transition-[opacity,translate] duration-200 ease-out-expo starting:-translate-y-1 starting:opacity-0',
          panelClassName
        )}
      >
        <div className={cn(SCROLLER, 'mr-1 px-2.5')}>{list}</div>
      </PopoverContent>
    </Popover>
  );
}
