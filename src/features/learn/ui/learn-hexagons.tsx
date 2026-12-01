'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import { CATEGORIES, type LEARN_SECTIONS } from '@/features/learn/ui/category-tiles';
import { cn } from '@/utils/css-class';

import type { CSSProperties } from 'react';

import styles from '@/features/learn/ui/learn-hexagons.module.css';

type LearnSection = (typeof LEARN_SECTIONS)[number];

/** A pointy-topped hexagon's outline, as a clip path. */
const HEX_CLIP = 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)';
const SQRT3 = Math.sqrt(3);

interface ISectionsProps {
  section: LearnSection;
  onSelect: (section: LearnSection) => void;
  /** Left out altogether, by key. */
  hidden?: string[];
  className?: string;
}

/** The sections shown, in order. */
function sectionsOf(hidden: string[]) {
  return CATEGORIES.filter((c) => !hidden.includes(c.key));
}

/** Short names for a phone's small hexagons; the full one is each one's title. */
const SHORT: Record<string, string> = {
  free: 'Courses',
  'ai-tools': 'AI tools',
  standard: 'Standard',
  conferences: 'Events',
};

/**
 * Learn's sections as hexagons in a row along the top of its left column: white, the open one
 * navy, their names in bold capitals, rising in one after another.
 */
export function LearnSectionHexes({ section, onSelect, hidden = [], className }: ISectionsProps) {
  const sections = sectionsOf(hidden);
  return (
    // no room over them: their tops level with the card's beside them
    <nav
      aria-label="Learn sections"
      className={cn(
        'no-scrollbar flex shrink-0 items-start gap-2 overflow-x-auto px-1 pb-2',
        className
      )}
    >
      {sections.map((category, i) => {
        const on = category.key === section;
        return (
          <button
            key={category.key}
            type="button"
            aria-pressed={on}
            title={category.label}
            onClick={() => onSelect(category.key as LearnSection)}
            className="relative aspect-[0.866] w-[100px] min-w-[80px] drop-shadow-[0_5px_10px_rgb(28_40_72/0.16)] transition-transform active:scale-95"
          >
            <span
              className={cn(styles.appear, 'absolute inset-0 block')}
              style={{ '--appear-delay': `${60 + i * 70}ms` } as CSSProperties}
            >
              <span
                lang="en"
                className={cn(
                  'absolute inset-0 flex items-center justify-center px-[12%] text-center text-[12px] leading-[14px] font-bold tracking-[0.03em] uppercase hyphens-auto transition-colors duration-300',
                  on ? 'bg-[#002766] text-white' : 'text-primary-9 bg-white'
                )}
                style={{ clipPath: HEX_CLIP }}
              >
                {category.label}
              </span>
            </span>
          </button>
        );
      })}
    </nav>
  );
}

/**
 * The sections on a phone, along the foot of the window: white hexagons in a row, the open one
 * navy, short names where the full one is long. It keeps its own height free at the end of the
 * page, so nothing is left under it.
 */
export function LearnHexFoot({ section, onSelect, hidden = [], className }: ISectionsProps) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const sections = sectionsOf(hidden);
  const row = (
    <nav
      aria-label="Learn sections"
      // no strip of its own: the hexagons on the page's background
      className="no-scrollbar fixed inset-x-0 bottom-0 z-30 flex gap-2 overflow-x-auto px-4 pt-2 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:hidden"
    >
      {sections.map((category, i) => {
        const on = category.key === section;
        return (
          <button
            key={category.key}
            type="button"
            aria-pressed={on}
            title={category.label}
            onClick={() => onSelect(category.key as LearnSection)}
            className="w-[74px] shrink-0 transition-transform active:scale-95"
          >
            <span
              className={cn(styles.appear, 'block')}
              style={{ '--appear-delay': `${60 + i * 80}ms` } as CSSProperties}
            >
              <span
                className="relative block drop-shadow-[0_5px_9px_rgb(28_40_72/0.16)]"
                style={{ aspectRatio: `${SQRT3} / 2` }}
              >
                <span
                  lang="en"
                  className={cn(
                    'absolute inset-0 flex items-center justify-center overflow-hidden px-1.5 text-center text-[10.5px] leading-[12.5px] font-bold tracking-[0.03em] uppercase hyphens-auto transition-colors duration-300',
                    on ? 'bg-[#002766] text-white' : 'text-primary-9 bg-white'
                  )}
                  style={{ clipPath: HEX_CLIP }}
                >
                  {SHORT[category.key] ?? category.label}
                </span>
              </span>
            </span>
          </button>
        );
      })}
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
