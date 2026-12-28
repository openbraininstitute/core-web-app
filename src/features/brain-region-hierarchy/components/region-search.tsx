'use client';

import { LoadingOutlined, SearchOutlined } from '@ant-design/icons';
import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react';
import { match } from 'ts-pattern';

import { GLASS_PANEL } from '@/features/brain-atlas-viewer/constants';
import { RegionTree } from '@/features/brain-region-hierarchy/components/region-tree';
import { useRegionPreview } from '@/features/brain-region-hierarchy/hooks/use-region-preview';
import {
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
const PLACEHOLDER = 'Find a brain region';

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

const rowOf = (treeId: string, regionId: string) =>
  document.getElementById(regionRowId(treeId, regionId))?.querySelector('[data-row]');

interface IRegionSearchProps {
  root: ITreeRegion;
  shapeless: ReadonlySet<string>;
  selectedId?: string;
  onChoose: (regionId: string) => void;
  onPreview?: (regionId: string | null) => void;
  isTravelling?: boolean;
  /** The tree stays open under the box, in place of a panel that floats. */
  isInline?: boolean;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  panelClassName?: string;
}

export function RegionSearch({
  root,
  shapeless,
  selectedId,
  onChoose,
  onPreview,
  isTravelling = false,
  isInline = false,
  placeholder = PLACEHOLDER,
  className,
  inputClassName,
  panelClassName,
}: IRegionSearchProps) {
  const treeId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [isFocused, setIsFocused] = useState(false);
  const [steppedId, setSteppedId] = useState<string | null>(null);
  const [flipped, setFlipped] = useState<ReadonlySet<string>>(new Set());

  const query = useDeferredValue(text);
  const found = useMemo(() => searchRegions(root, query), [root, query]);
  const onTheWay = new Set(pathTo(root, selectedId) ?? [root.id]);
  const isListed = isInline || isFocused;
  const isOpen = (regionId: string) =>
    (found ? found.open.has(regionId) : regionId === root.id || onTheWay.has(regionId)) !==
    flipped.has(regionId);

  const rows = isListed ? regionsShown(root, found, isOpen) : [];
  const steps = found
    ? rows.filter(({ id }) => found.matches.has(id) || !found.parents.has(id))
    : rows;
  const activeId = steppedId ?? (found ? found.best : selectedId);
  const isMissing = !!found && found.matches.size === 0;

  const { previewSoon, stopPreview } = useRegionPreview({
    regionId: isListed && activeId !== selectedId ? activeId : undefined,
    shapeless,
    onPreview,
  });

  useEffect(() => {
    const firstId = found ? found.best : selectedId;
    if (!isListed || !firstId) return;
    const frame = requestAnimationFrame(() => {
      rowOf(treeId, firstId)?.scrollIntoView({ block: 'center' });
    });
    return () => cancelAnimationFrame(frame);
  }, [isListed, found, selectedId, treeId]);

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
    setText('');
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
    const next = steps.at((at + by + steps.length) % steps.length);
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
    <div className={cn('relative', isInline ? 'shrink-0' : className)}>
      <span className="pointer-events-none absolute inset-y-0 left-3.5 z-10 flex items-center text-(--brain-ink)/70">
        {isTravelling ? <LoadingOutlined spin /> : <SearchOutlined />}
      </span>
      <Input
        ref={inputRef}
        type="text"
        role="combobox"
        value={text}
        placeholder={placeholder}
        aria-label={PLACEHOLDER}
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
          'h-10 rounded-full border-(--brain-ink)/20 bg-(--brain-pane)/80 pr-10 pl-10 text-sm text-(--brain-ink) backdrop-blur-md',
          'placeholder:text-(--brain-ink)/70 hover:border-(--brain-ink)/40 focus-visible:border-(--brain-accent) focus-visible:ring-(--brain-accent)/40',
          inputClassName
        )}
        onChange={(event) => {
          setText(event.target.value);
          setSteppedId(null);
          setFlipped(new Set());
        }}
        onFocus={() => setIsFocused(true)}
        onBlur={isInline ? undefined : leave}
        onKeyDown={onKeyDown}
      />
      {!isInline && !isFocused && (
        <kbd className="pointer-events-none absolute inset-y-0 right-3 z-10 my-auto hidden h-5 items-center rounded border border-(--brain-ink)/25 px-1.5 text-xs text-(--brain-ink)/60 lg:flex">
          {FOCUS_KEY}
        </kbd>
      )}
    </div>
  );

  const tree = isMissing ? (
    <p className="px-3 py-2 text-sm text-(--brain-ink)/80">No region matches “{query.trim()}”.</p>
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
        <div className="secondary-scrollbar min-h-0 flex-1 overflow-y-auto px-1 pb-2">{tree}</div>
      </search>
    );
  }

  return (
    <Popover open={isFocused}>
      <PopoverAnchor asChild>{box}</PopoverAnchor>
      <PopoverContent
        align="start"
        sideOffset={8}
        collisionPadding={12}
        data-testid="brain-region-search-panel"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
        onMouseDown={(event) => event.preventDefault()}
        className={cn(
          GLASS_PANEL,
          'secondary-scrollbar [&::-webkit-scrollbar-track]:bg-transparent! z-[10000] max-h-(--radix-popover-content-available-height) w-124 max-w-[calc(100vw-2rem)] overflow-y-auto bg-(--brain-pane)/85 p-2 text-(--brain-ink) transition-[opacity,translate] duration-200 ease-out-expo starting:-translate-y-1 starting:opacity-0',
          panelClassName
        )}
      >
        {tree}
      </PopoverContent>
    </Popover>
  );
}
