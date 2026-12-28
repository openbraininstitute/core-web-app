'use client';

import { LoadingOutlined, SearchOutlined } from '@ant-design/icons';
import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react';
import { match, P } from 'ts-pattern';

import {
  CONTROL_TITLE,
  CONTROL_VALUE,
  GLASS_PANEL,
  WHOLE_BRAIN_COLOR,
} from '@/features/brain-atlas-viewer/constants';
import { RegionTree } from '@/features/brain-region-hierarchy/components/region-tree';
import { normalizeBrainRegionName } from '@/features/brain-region-hierarchy/helpers';
import { useRegionPreview } from '@/features/brain-region-hierarchy/hooks/use-region-preview';
import {
  openAtFirst,
  pathTo,
  regionRowId,
  regionsShown,
  searchRegions,
} from '@/features/brain-region-hierarchy/region-tree';
import { Input } from '@/ui/molecules/input';
import { Popover, PopoverAnchor, PopoverContent } from '@/ui/molecules/popover';
import { cn } from '@/utils/css-class';

import type { KeyboardEvent } from 'react';
import type { ITreeRegion } from '@/features/brain-region-hierarchy/types';

const FOCUS_KEY = '/';
const TITLE = 'Brain region';
const PLACEHOLDER = 'Find a brain region';
const VIEW_EDGE = { top: 12, right: 12, bottom: 24, left: 12 };
const WHOLE_BRAIN = 'Whole brain';

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

const rowOf = (treeId: string, regionId: string) =>
  document.getElementById(regionRowId(treeId, regionId))?.querySelector('[data-row]');

interface IRegionSearchProps {
  tree: ITreeRegion;
  shapeless: ReadonlySet<string>;
  selectedId?: string;
  onChoose: (regionId: string) => void;
  onPreview?: (regionId: string | null) => void;
  isTravelling?: boolean;
  /** The tree stays open under the box, in place of a panel that floats. */
  isInline?: boolean;
  className?: string;
  panelClassName?: string;
}

export function RegionSearch({
  tree,
  shapeless,
  selectedId,
  onChoose,
  onPreview,
  isTravelling = false,
  isInline = false,
  className,
  panelClassName,
}: IRegionSearchProps) {
  const treeId = useId();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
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
    const frame = requestAnimationFrame(() => {
      rowOf(treeId, topId)?.scrollIntoView({ block: 'center' });
    });
    return () => cancelAnimationFrame(frame);
  }, [isListed, found, isCleared, selectedId, root.id, treeId]);

  useEffect(() => {
    if (isInline) return;
    const focusSearch = (event: globalThis.KeyboardEvent) => {
      if (event.key !== FOCUS_KEY || event.ctrlKey || event.metaKey || event.altKey) return;
      if (isTyping(event.target)) return;
      event.preventDefault();
      inputRef.current?.focus();
    };
    window.addEventListener('keydown', focusSearch);
    return () => window.removeEventListener('keydown', focusSearch);
  }, [isInline]);

  const startOver = () => {
    setTyped(null);
    setSteppedId(null);
    setFlipped(new Set());
  };

  const leave = () => {
    stopPreview();
    onPreview?.(null);
    setIsFocused(false);
    startOver();
  };

  const choose = (regionId?: string) => {
    if (!regionId) return;
    onChoose(regionId);
    leave();
    inputRef.current?.blur();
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
        leave();
        inputRef.current?.blur();
      })
      .otherwise(() => undefined);
  };

  const box = (
    <label
      htmlFor={inputId}
      onMouseDown={(event) => {
        if (event.target !== inputRef.current) event.preventDefault();
      }}
      className={cn(
        'flex cursor-text items-center gap-2.5 rounded-full border border-(--brain-ink)/20 bg-(--brain-pane)/80 pr-3.5 pl-4 text-(--brain-ink) backdrop-blur-md transition-[border-color,box-shadow]',
        'not-focus-within:hover:border-(--brain-ink)/40 focus-within:border-(--brain-accent) focus-within:ring-1 focus-within:ring-(--brain-accent)/40',
        isInline ? 'h-10 shrink-0' : cn('h-12.5', className)
      )}
    >
      <span className="flex min-w-0 flex-1 flex-col">
        {!isInline && <span className={CONTROL_TITLE}>{TITLE}</span>}
        <Input
          ref={inputRef}
          id={inputId}
          type="text"
          role="combobox"
          value={isInline ? text : (typed ?? selectedName)}
          placeholder={PLACEHOLDER}
          aria-label={isInline ? PLACEHOLDER : undefined}
          aria-haspopup="tree"
          aria-expanded={isListed}
          aria-controls={treeId}
          aria-autocomplete="list"
          aria-activedescendant={
            isListed && activeId && !isMissing ? regionRowId(treeId, activeId) : undefined
          }
          autoComplete="off"
          spellCheck={false}
          data-testid="brain-region-search-input"
          className={cn(
            'h-5 rounded-none border-0 p-0 text-ellipsis text-(--brain-ink) shadow-none placeholder:font-normal placeholder:text-(--brain-ink)/70 focus-visible:ring-0',
            isInline ? 'text-sm' : cn(CONTROL_VALUE, 'md:text-base')
          )}
          onChange={(event) => {
            setTyped(event.target.value);
            setSteppedId(null);
            setFlipped(new Set());
          }}
          onFocus={({ target }) => {
            setIsFocused(true);
            requestAnimationFrame(() => target.select());
          }}
          onBlur={isInline ? undefined : leave}
          onKeyDown={onKeyDown}
        />
      </span>
      {!isInline && !isFocused && (
        <kbd
          aria-hidden
          className="hidden h-5 items-center rounded border border-(--brain-ink)/25 px-1.5 text-xs text-(--brain-ink)/60 lg:flex"
        >
          {FOCUS_KEY}
        </kbd>
      )}
      <span
        aria-hidden
        className={cn('flex items-center text-(--brain-ink)/70', isInline && 'order-first')}
      >
        {isTravelling ? <LoadingOutlined spin /> : <SearchOutlined />}
      </span>
    </label>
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
          'secondary-scrollbar [&::-webkit-scrollbar-track]:bg-transparent! z-[10000] max-h-(--radix-popover-content-available-height) w-(--radix-popover-trigger-width) overflow-y-auto bg-(--brain-pane)/90 p-2.5 text-(--brain-ink) transition-[opacity,translate] duration-200 ease-out-expo starting:-translate-y-1 starting:opacity-0',
          panelClassName
        )}
      >
        {list}
      </PopoverContent>
    </Popover>
  );
}
