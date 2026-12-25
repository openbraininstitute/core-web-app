import { ArrowLeftOutlined } from '@ant-design/icons';
import { useAtomValue, useSetAtom } from 'jotai';
import { useEffect, useRef } from 'react';

import { pointedRegionAtom, regionUnderMouseAtom } from '@/features/brain-atlas-viewer/atoms';
import { WHOLE_BRAIN_COLOR } from '@/features/brain-atlas-viewer/constants';
import { findRegion } from '@/features/brain-atlas-viewer/helpers';
import { Button } from '@/ui/molecules/button';
import { cn } from '@/utils/css-class';

import type { IBrainPart, IRegionNode } from '@/features/brain-atlas-viewer/types';

interface IRegionFact {
  label: string;
  value: string;
}

export function RegionHeader({
  region,
  path,
  facts,
  note,
  onLeave,
  onTravel,
}: {
  region: IRegionNode;
  path: IRegionNode[];
  facts: IRegionFact[];
  note?: string;
  onLeave?: () => void;
  onTravel: (region: IBrainPart) => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (document.activeElement !== document.body) return;
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  const setPointed = useSetAtom(pointedRegionAtom);
  useEffect(() => () => setPointed(null), [setPointed]);

  const underMouse = useAtomValue(regionUnderMouseAtom);
  const markedId =
    underMouse && region.children.find((child) => findRegion(child, underMouse) !== null)?.id;
  const listRef = useRef<HTMLElement>(null);
  const markedRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const list = listRef.current;
    const marked = markedRef.current;
    if (!markedId || !list || !marked) return;
    const { top, bottom } = list.getBoundingClientRect();
    const place = marked.getBoundingClientRect();
    const above = Math.floor(Math.min(0, place.top - top));
    const below = Math.ceil(Math.max(0, place.bottom - bottom));
    list.scrollTop += above + below;
  }, [markedId]);

  return (
    <header className="flex flex-col gap-5">
      {onLeave && (
        <Button
          type="button"
          rounded
          variant="icon"
          data-testid="region-world-leave"
          className="self-start border border-(--brain-ink)/20 text-(--brain-ink) hover:bg-(--brain-ink)/10 focus-visible:ring-(--brain-accent)/60"
          onClick={onLeave}
        >
          <ArrowLeftOutlined />
          Back to the brain
        </Button>
      )}

      <div>
        {path.length > 0 && (
          <nav aria-label="Parent regions" className="-ml-1.5 flex flex-wrap items-center">
            {path.map((parent, index) => (
              <span key={parent.id} className="flex items-center text-sm text-(--brain-ink)/60">
                <Button
                  type="button"
                  variant="icon"
                  className="h-7 px-1.5 py-0 font-normal text-(--brain-ink)/70 hover:text-(--brain-ink) focus-visible:ring-(--brain-accent)/60"
                  onClick={() => onTravel(parent)}
                >
                  {index > 0 ? parent.name : 'Whole brain'}
                </Button>
                <span aria-hidden>/</span>
              </span>
            ))}
          </nav>
        )}
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="outline-none flex items-start gap-3 text-4xl leading-tight font-semibold tracking-tight text-balance text-(--brain-ink)"
        >
          <span
            aria-hidden
            className="mt-3.5 size-4 shrink-0 rounded-full"
            style={{ backgroundColor: path.length > 0 ? region.color : WHOLE_BRAIN_COLOR }}
          />
          {path.length > 0 ? region.name : 'Whole brain'}
        </h1>
        {note && (
          <p className="mt-2 max-w-prose text-base text-pretty text-(--brain-ink)/80">{note}</p>
        )}
      </div>

      {facts.length > 0 && (
        <dl className="flex flex-wrap gap-x-10 gap-y-3">
          {facts.map(({ label, value }) => (
            <div key={label} className="flex flex-col-reverse">
              <dt className="text-sm text-(--brain-ink)/60">{label}</dt>
              <dd className="text-2xl font-semibold text-(--brain-ink) tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      )}

      {region.children.length > 0 && (
        <nav
          ref={listRef}
          aria-label="Regions inside"
          className="flex max-h-20 flex-wrap gap-1.5 overflow-y-auto secondary-scrollbar"
        >
          {region.children.map((child) => (
            <Button
              key={child.id}
              ref={child.id === markedId ? markedRef : undefined}
              type="button"
              rounded
              variant="icon"
              data-marked={child.id === markedId}
              className={cn(
                'h-8 border border-(--brain-ink)/15 px-3 py-0 font-normal text-(--brain-ink)/85 hover:border-(--brain-ink)/40 hover:text-(--brain-ink) focus-visible:ring-(--brain-accent)/60',
                child.id === markedId &&
                  'border-(--brain-ink)/40 bg-(--brain-ink)/10 text-(--brain-ink)'
              )}
              onPointerEnter={({ pointerType }) => {
                if (pointerType !== 'touch') setPointed(child.id);
              }}
              onPointerLeave={() => setPointed(null)}
              onFocus={() => setPointed(child.id)}
              onBlur={() => setPointed(null)}
              onClick={() => onTravel(child)}
            >
              <span
                aria-hidden
                className="size-2 rounded-full"
                style={{ backgroundColor: child.color }}
              />
              {child.name}
            </Button>
          ))}
        </nav>
      )}
    </header>
  );
}
