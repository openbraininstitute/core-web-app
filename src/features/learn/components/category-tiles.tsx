'use client';

/** The Learn page's Dev settings: their menu, switches and design steppers. TEMPORARY. */

import { useEffect, useRef, useState } from 'react';
import { match } from 'ts-pattern';

import { cn } from '@/utils/css-class';

/** ‹ 2/6 · Gradient glow › - steps through `options`, wrapping round; and marks `defaultValue`. */
export function DesignSwitcher({
  what,
  options,
  value,
  defaultValue,
  onChange,
}: {
  what: string;
  options: readonly string[];
  value: number;
  defaultValue?: number;
  onChange: (value: number) => void;
}) {
  const n = options.length;
  const step = (by: number) => onChange((value + by + n) % n);
  const arrow =
    'flex size-[28px] items-center justify-center rounded-full text-[15px] text-primary-9 hover:bg-[#f0f5ff]';
  return (
    <div className="flex items-center gap-[4px] rounded-full border border-neutral-2 bg-white/95 px-[4px] py-[3px] shadow-[0_4px_14px_rgba(0,39,102,0.12)] backdrop-blur">
      <button
        type="button"
        aria-label={`Previous ${what}`}
        className={arrow}
        onClick={() => step(-1)}
      >
        ‹
      </button>
      <span className="min-w-[132px] text-center text-[11px] leading-[15px] font-semibold text-neutral-4">
        <span className="text-label">{what}</span> {String.fromCharCode(65 + value)} ·{' '}
        {options[value]}
      </span>
      <button type="button" aria-label={`Next ${what}`} className={arrow} onClick={() => step(1)}>
        ›
      </button>
      {defaultValue !== undefined && <DefaultMark what={String.fromCharCode(65 + defaultValue)} />}
    </div>
  );
}

/** Beside an option: what its default is - Default on, Default off, or the default design's letter. */
function DefaultMark({ what }: { what: string }) {
  return (
    <span className="shrink-0 rounded-full bg-[#e6f4ff] px-[6px] py-[1px] text-[9.5px] leading-[13px] font-semibold whitespace-nowrap text-primary-7">
      Default {what}
    </span>
  );
}

/** A labelled on/off switch, in the same pill as DesignSwitcher, with its default marked. TEMPORARY. */
export function SettingToggle({
  label,
  on,
  defaultOn,
  onChange,
}: {
  label: string;
  on: boolean;
  defaultOn?: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="flex items-center gap-[8px] rounded-full border border-neutral-2 bg-white/95 py-[4px] pr-[6px] pl-[12px] text-[11px] leading-[15px] font-semibold text-neutral-4 shadow-[0_4px_14px_rgba(0,39,102,0.12)] backdrop-blur"
    >
      {label}
      {defaultOn !== undefined && <DefaultMark what={defaultOn ? 'on' : 'off'} />}
      <span
        className={cn(
          'relative h-[18px] w-[32px] shrink-0 rounded-full transition-colors',
          on ? 'bg-primary-9' : 'bg-neutral-2'
        )}
      >
        <span
          className={cn(
            'absolute top-[2px] left-[2px] size-[14px] rounded-full bg-white shadow transition-transform',
            on && 'translate-x-[14px]'
          )}
        />
      </span>
    </button>
  );
}

/** The gear on the Dev settings' button. */
const GEAR = (
  <svg viewBox="0 0 16 16" aria-hidden="true" className="size-[16px]">
    <path
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
      strokeLinejoin="round"
      d="M6.9 1.6h2.2l.35 1.75 1.2.5 1.5-1 1.55 1.55-1 1.5.5 1.2 1.75.35v2.2l-1.75.35-.5 1.2 1 1.5-1.55 1.55-1.5-1-1.2.5-.35 1.75H6.9l-.35-1.75-1.2-.5-1.5 1-1.55-1.55 1-1.5-.5-1.2-1.75-.35V6.9l1.75-.35.5-1.2-1-1.5L3.85 2.3l1.5 1 1.2-.5.35-1.75Z"
    />
    <circle cx="8" cy="8" r="2.1" fill="none" stroke="currentColor" strokeWidth="1.2" />
  </svg>
);

/**
 * The bottom-right corner of the card: one gear, Dev settings, opening Learn's settings and —
 * TEMPORARY — the design options, in their groups: Courses in the first column, Help and Sections
 * in the second, Appearance in the third, so that all of it fits the window. Clicked again, or
 * anywhere else, or Escape, and they close.
 */
export function OptionMenus({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!open) return;
    const away = (ev: PointerEvent) => {
      if (!root.current?.contains(ev.target as Node)) setOpen(false);
    };
    const key = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', key);
    };
  }, [open]);
  return (
    <div ref={root} className="absolute right-[12px] bottom-[12px] z-20">
      {open && (
        <div
          role="dialog"
          aria-label="Dev settings"
          className="absolute right-0 bottom-full mb-[8px] flex max-h-[calc(100dvh-90px)] w-max flex-col gap-[10px] overflow-y-auto rounded-[16px] border border-rule bg-white/90 p-[12px] shadow-[0_12px_32px_rgba(0,39,102,0.18)] backdrop-blur"
        >
          <div className="flex items-baseline justify-between gap-[16px] px-[4px]">
            <span className="text-[12px] leading-[16px] font-bold tracking-[0.8px] text-primary-9 uppercase">
              Dev settings
            </span>
            <span className="text-[10.5px] leading-[14px] text-label">
              each option's default marked
            </span>
          </div>
          <div className="grid grid-flow-col grid-rows-[auto_1fr] items-start gap-x-[16px] gap-y-[14px] [&>section:first-child]:row-span-2 [&>section:last-child]:row-span-2">
            {children}
          </div>
        </div>
      )}
      <button
        type="button"
        aria-label={open ? 'Close the dev settings' : 'Dev settings'}
        aria-expanded={open}
        title="Dev settings"
        onClick={() => setOpen(!open)}
        className={cn(
          'flex size-[32px] items-center justify-center rounded-full border bg-white/90 text-neutral-4 shadow-[0_2px_8px_rgba(0,39,102,0.12)] backdrop-blur transition-colors hover:text-primary-9',
          open ? 'border-primary-9 text-primary-9' : 'border-rule'
        )}
      >
        {GEAR}
      </button>
    </div>
  );
}

/** One group of the Dev settings: its name, then its options in a column. */
export function OptionMenu({
  title,
  children,
}: {
  title: 'Appearance' | 'Courses' | 'Help' | 'Sections';
  children: React.ReactNode;
}) {
  return (
    <section aria-label={title} className="flex flex-col items-end gap-[4px]">
      <span className="self-start px-[4px] text-[11px] leading-[15px] font-bold tracking-[0.8px] text-label uppercase">
        {title}
      </span>
      {children}
    </section>
  );
}
