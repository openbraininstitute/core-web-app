'use client';

import { LoadingOutlined, SearchOutlined } from '@ant-design/icons';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { match } from 'ts-pattern';

import { GLASS_PANEL } from '@/features/brain-atlas-viewer/constants';
import { searchRegions } from '@/features/brain-atlas-viewer/helpers';
import { Button } from '@/ui/molecules/button';
import { Input } from '@/ui/molecules/input';
import { cn } from '@/utils/css-class';

import type { KeyboardEvent } from 'react';
import type { IRegionEntry } from '@/features/brain-atlas-viewer/types';

const MOST_RESULTS = 8;
const PREVIEW_AFTER_MS = 320;
const FOCUS_KEY = '/';

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

function RegionOption({
  id,
  region,
  isActive,
  onPoint,
  onChoose,
}: {
  id: string;
  region: IRegionEntry;
  isActive: boolean;
  onPoint: () => void;
  onChoose: () => void;
}) {
  return (
    <Button
      id={id}
      type="button"
      variant="icon"
      role="option"
      tabIndex={-1}
      aria-selected={isActive}
      data-testid="brain-region-search-option"
      onPointerMove={onPoint}
      onPointerDown={(event) => event.preventDefault()}
      onClick={onChoose}
      className={cn(
        'h-auto w-full justify-start gap-3 rounded-xl px-3 py-2 text-left font-normal text-(--brain-ink) duration-100',
        isActive && 'bg-(--brain-ink)/12'
      )}
    >
      <span
        className="size-2.5 shrink-0 rounded-full"
        style={{ backgroundColor: region.color }}
        aria-hidden
      />
      <span className="flex min-w-0 grow flex-col">
        <span className="truncate text-sm font-medium">{region.name}</span>
        <span className="truncate text-xs text-(--brain-ink)/80">
          {region.hasShape ? region.parent : 'No 3D shape in this atlas'}
        </span>
      </span>
      <span className="max-w-24 shrink-0 truncate text-xs text-(--brain-ink)/80">
        {region.acronym}
      </span>
    </Button>
  );
}

export interface IRegionSearchProps {
  regions: IRegionEntry[];
  isTravelling: boolean;
  /** The region under the cursor of the list, or null when the search ends without a choice. */
  onPreview: (regionId: string | null) => void;
  onChoose: (regionId: string) => void;
  className?: string;
}

/** Finds a brain region by name or acronym; the brain flies to each answer as it is pointed at. */
export function RegionSearch({
  regions,
  isTravelling,
  onPreview,
  onChoose,
  className,
}: IRegionSearchProps) {
  const listId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [text, setText] = useState('');
  const [active, setActive] = useState(0);
  const [isOpen, setIsOpen] = useState(false);

  const found = useMemo(() => searchRegions(regions, text, MOST_RESULTS), [regions, text]);
  const isListed = isOpen && text.trim().length > 0;
  const pointed = isListed ? found[active] : undefined;
  const pointedId = pointed?.hasShape ? pointed.id : null;

  const preview = useRef(onPreview);
  useEffect(() => {
    preview.current = onPreview;
  });
  useEffect(() => {
    if (!pointedId) return;
    const timer = setTimeout(() => preview.current(pointedId), PREVIEW_AFTER_MS);
    return () => clearTimeout(timer);
  }, [pointedId]);

  useEffect(() => {
    const focusSearch = (event: globalThis.KeyboardEvent) => {
      if (event.key !== FOCUS_KEY || event.ctrlKey || event.metaKey || event.altKey) return;
      if (isTyping(event.target)) return;
      event.preventDefault();
      inputRef.current?.focus();
    };
    window.addEventListener('keydown', focusSearch);
    return () => window.removeEventListener('keydown', focusSearch);
  }, []);

  const end = () => {
    setIsOpen(false);
    setText('');
    setActive(0);
  };

  const choose = (region: IRegionEntry | undefined) => {
    if (!region) return;
    onChoose(region.id);
    end();
    inputRef.current?.blur();
  };

  const giveUp = () => {
    onPreview(null);
    end();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const step = (by: number) => {
      event.preventDefault();
      if (found.length > 0) setActive((active + by + found.length) % found.length);
    };
    match(event.key)
      .with('ArrowDown', () => step(1))
      .with('ArrowUp', () => step(-1))
      .with('Enter', () => choose(pointed))
      .with('Escape', () => {
        event.stopPropagation();
        giveUp();
        inputRef.current?.blur();
      })
      .otherwise(() => undefined);
  };

  return (
    <search
      className={cn('relative text-(--brain-ink)', className)}
      data-testid="brain-region-search"
    >
      <span className="pointer-events-none absolute inset-y-0 left-3.5 z-10 flex items-center text-(--brain-ink)/70">
        {isTravelling ? <LoadingOutlined spin /> : <SearchOutlined />}
      </span>
      <Input
        ref={inputRef}
        type="text"
        role="combobox"
        value={text}
        placeholder="Find a brain region"
        aria-label="Find a brain region"
        aria-expanded={isListed}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={pointed ? `${listId}-${active}` : undefined}
        autoComplete="off"
        spellCheck={false}
        data-testid="brain-region-search-input"
        className={cn(
          'h-10 rounded-full border-(--brain-ink)/20 bg-(--brain-pane)/80 pr-10 pl-10 text-sm text-(--brain-ink) backdrop-blur-md',
          'placeholder:text-(--brain-ink)/60 hover:border-(--brain-ink)/40 focus-visible:border-(--brain-accent) focus-visible:ring-(--brain-accent)/40'
        )}
        onChange={(event) => {
          setText(event.target.value);
          setActive(0);
          setIsOpen(true);
        }}
        onFocus={() => setIsOpen(true)}
        onBlur={giveUp}
        onKeyDown={onKeyDown}
      />
      {!isListed && (
        <kbd className="pointer-events-none absolute inset-y-0 right-3 z-10 my-auto hidden h-5 items-center rounded border border-(--brain-ink)/25 px-1.5 text-xs text-(--brain-ink)/60 lg:flex">
          {FOCUS_KEY}
        </kbd>
      )}
      {isListed && (
        <div
          data-testid="brain-region-search-list"
          className={cn(
            GLASS_PANEL,
            'absolute inset-x-0 top-12 z-30 bg-(--brain-pane)/65 p-1.5 transition-[opacity,translate] duration-200 ease-out-expo starting:-translate-y-1 starting:opacity-0'
          )}
        >
          {found.length === 0 && (
            <p className="px-3 py-2 text-sm text-(--brain-ink)/70">
              No region matches “{text.trim()}”.
            </p>
          )}
          <div id={listId} role="listbox" aria-label="Brain regions">
            {found.map((region, index) => (
              <RegionOption
                key={region.id}
                id={`${listId}-${index}`}
                region={region}
                isActive={index === active}
                onPoint={() => setActive(index)}
                onChoose={() => choose(region)}
              />
            ))}
          </div>
        </div>
      )}
    </search>
  );
}
