'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import { SECTION_SHORT_NAMES } from '@/features/learn/constants';
import { visibleSections } from '@/features/learn/helpers';
import { cn } from '@/utils/css-class';

import type { CSSProperties } from 'react';
import type { TLearnSection } from '@/features/learn/types';

import styles from '@/features/learn/components/learn-hexagons.module.css';

/** A pointy-topped hexagon's outline, as a clip path. */
const HEX_CLIP = 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)';
const HEX_SHADOW = 'drop-shadow-[0_3px_5px_rgb(0_39_102/0.12)]';
const SQRT3 = Math.sqrt(3);

interface ISectionsProps {
  section: TLearnSection;
  onSelect: (section: TLearnSection) => void;
  /** Left out altogether, by key. */
  hidden?: string[];
  className?: string;
}

/**
 * Learn's sections as hexagons in a row along the top of its left column: white, the open one
 * navy, their names in bold capitals, rising in one after another.
 */
export function LearnSectionHexes({ section, onSelect, hidden = [], className }: ISectionsProps) {
  const sections = visibleSections(hidden);
  return (
    // room for their shadows, their tops still level with the card's beside them
    <nav
      aria-label="Learn sections"
      className={cn(
        'no-scrollbar -mx-2.5 -mt-3 -mb-2 flex shrink-0 overflow-x-auto px-3.5 pt-3 pb-4',
        className
      )}
    >
      <div className={cn('flex min-w-0 flex-1 items-start gap-2', HEX_SHADOW)}>
        {sections.map((category, i) => {
          const on = category.key === section;
          return (
            <button
              key={category.key}
              type="button"
              aria-pressed={on}
              title={category.label}
              onClick={() => onSelect(category.key as TLearnSection)}
              className="relative aspect-[0.866] w-[100px] min-w-[80px] transition-transform active:scale-95"
            >
              <span
                className={cn(styles.appear, 'absolute inset-0 block')}
                style={{ '--appear-delay': `${60 + i * 70}ms` } as CSSProperties}
              >
                <span
                  lang="en"
                  className={cn(
                    'absolute inset-0 flex items-center justify-center px-[12%] text-center text-[12px] leading-[14px] font-bold tracking-[0.03em] uppercase hyphens-auto transition-colors duration-300',
                    on ? 'bg-primary-9 text-white' : 'text-primary-9 bg-white'
                  )}
                  style={{ clipPath: HEX_CLIP }}
                >
                  {category.label}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

/**
 * The sections on a phone, over the toolbar's tabs at the foot of the window: white hexagons in a row, the open one
 * navy, short names where the full one is long. It keeps its own height free at the end of the
 * page, so nothing is left under it.
 */
export function LearnHexFoot({ section, onSelect, hidden = [], className }: ISectionsProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const sections = visibleSections(hidden);
  const row = (
    <nav
      aria-label="Learn sections"
      // no strip of its own: the hexagons on the page's background
      className="no-scrollbar fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 flex overflow-x-auto px-4 pt-2 pb-3 md:hidden"
    >
      <div className={cn('flex min-w-0 flex-1 items-start gap-2', HEX_SHADOW)}>
        {sections.map((category, i) => {
          const on = category.key === section;
          return (
            <button
              key={category.key}
              type="button"
              aria-pressed={on}
              title={category.label}
              onClick={() => onSelect(category.key as TLearnSection)}
              className="w-[74px] shrink-0 transition-transform active:scale-95"
            >
              <span
                className={cn(styles.appear, 'block')}
                style={{ '--appear-delay': `${60 + i * 80}ms` } as CSSProperties}
              >
                <span className="relative block" style={{ aspectRatio: `${SQRT3} / 2` }}>
                  <span
                    lang="en"
                    className={cn(
                      'absolute inset-0 flex items-center justify-center overflow-hidden px-1.5 text-center text-[10.5px] leading-[12.5px] font-bold tracking-[0.03em] uppercase hyphens-auto transition-colors duration-300',
                      on ? 'bg-primary-9 text-white' : 'text-primary-9 bg-white'
                    )}
                    style={{ clipPath: HEX_CLIP }}
                  >
                    {SECTION_SHORT_NAMES[category.key] ?? category.label}
                  </span>
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
  return (
    <>
      {/* its room at the end of the page */}
      <div aria-hidden className={cn('h-[104px] shrink-0 md:hidden', className)} />
      {/* fixed to the window, out of any scrolling box it sits in */}
      {mounted && createPortal(row, document.body)}
    </>
  );
}
