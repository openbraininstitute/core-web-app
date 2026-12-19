'use client';

import {
  RiArrowDownSLine,
  RiErrorWarningLine,
  RiEyeLine,
  RiEyeOffLine,
  RiFocus3Line,
  RiStackLine,
} from '@remixicon/react';
import { useState } from 'react';
import { match } from 'ts-pattern';

import { Tooltip, TooltipContent, TooltipTrigger } from '@/ui/molecules/tooltip';
import { cn } from '@/utils/css-class';

import type { ReactNode } from 'react';
import type { ViewerTheme } from '@/features/scan-config/components/color-by/contrast';

import styles from '@/features/scan-config/components/color-by/chrome-animations.module.css';

export interface ISweepIndicator {
  /** Number of configurations the sweep spans. */
  count: number;
  /** Tooltip lines, one per swept parameter. */
  lines: ReadonlyArray<{ label: string; values: readonly string[]; selected: number }>;
}
export interface IViewerLegendEntry {
  /** What a toggle reports, and the row's React key. */
  key: string;
  label: string;
  color: string;
  /** Muted text after the label, e.g. a count. */
  detail?: string;
  /** Why the row draws less than it should, shown as a warning icon after the label. */
  warning?: string;
  /** A compact parameter-sweep indicator after the detail: the number of configurations, with a tooltip. */
  sweep?: ISweepIndicator;
  /** The row's focus button is off: nothing of it is drawn to frame. Only read where the legend has `onFocus`. */
  focusDisabled?: boolean;
}

function focusTitle(noun: string, isHidden?: boolean, focusDisabled?: boolean): string {
  return match({ isHidden, focusDisabled })
    .with({ isHidden: true }, () => `Show these ${noun} to focus on them`)
    .with({ focusDisabled: true }, () => `No ${noun} to focus on`)
    .otherwise(() => `Focus on these ${noun}`);
}

/**
 * A key for markers drawn over the viewer, one row per entry, each row showing or hiding its own
 * markers.
 *
 * Wears the colour-by dropdown's glass pill, and opens downward from it. Collapses rather than
 * closes: hiding an entry is reversible only from here, so a control that took the legend away
 * for good could take the markers with it.
 */
export function ViewerLegend({
  title,
  icon,
  noun,
  entries,
  hidden,
  onToggle,
  onFocus,
  onOpen,
  theme,
}: {
  title: string;
  /** Drawn at `size-4` before the title. */
  icon: ReactNode;
  /** Plural name of what a row draws, for the toggles' accessible names. */
  noun: string;
  entries: readonly IViewerLegendEntry[];
  hidden?: ReadonlySet<string>;
  onToggle?: (key: string) => void;
  /** Adds a focus button before each row's toggle, which frames the row's markers in the view. */
  onFocus?: (key: string) => void;
  /** Makes each row's name a button that opens the row in the form, without moving the camera. */
  onOpen?: (key: string) => void;
  /** Background-derived theme (adaptive mode); null keeps the fixed light styling. */
  theme?: ViewerTheme | null;
}) {
  const [open, setOpen] = useState(true);

  if (entries.length === 0) return null;

  const panelStyle = theme
    ? {
        background: theme.panelBackground,
        color: theme.foreground,
        boxShadow: `0 0 0 1px ${theme.panelRing}`,
      }
    : undefined;
  const mutedStyle = theme ? { color: theme.mutedForeground } : undefined;
  const hoverClass = theme
    ? theme.isDark
      ? 'hover:bg-white/15'
      : 'hover:bg-black/6'
    : 'hover:bg-neutral-100';

  return (
    <aside
      aria-label={title}
      style={panelStyle}
      className={cn(
        'pointer-events-auto flex flex-col backdrop-blur-sm transition-[border-radius]',
        open ? 'rounded-xl p-1' : 'rounded-full',
        !theme && 'bg-white text-primary-9 shadow-md ring-1 ring-black/5'
      )}
    >
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className={cn(
          styles.legendToggle,
          'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2',
          hoverClass
        )}
      >
        <span aria-hidden className="inline-flex size-4 shrink-0 [&>svg]:size-4">
          {icon}
        </span>
        <span className="mr-auto whitespace-nowrap">{title}</span>
        <RiArrowDownSLine
          aria-hidden
          className={cn(
            styles.chevronIcon,
            'size-4 shrink-0',
            open && styles.chevronIconOpen,
            !theme && 'text-neutral-400'
          )}
          style={mutedStyle}
        />
      </button>
      {open && (
        <ul className={cn(styles.panelReveal, 'flex flex-col gap-0.5 px-2 pt-0.5 pb-1.5')}>
          {entries.map(({ key, label, color, detail, warning, sweep, focusDisabled }) => {
            const isHidden = hidden?.has(key) ?? false;
            const EyeIcon = isHidden ? RiEyeOffLine : RiEyeLine;
            return (
              <li key={key} className="flex items-center gap-2">
                <span
                  aria-hidden
                  className={cn(
                    'size-2.5 shrink-0 rounded-full ring-1 ring-black/10',
                    isHidden && 'opacity-30'
                  )}
                  style={{ backgroundColor: color }}
                />
                <span
                  className={cn(
                    'mr-auto min-w-0 text-xs font-medium whitespace-nowrap',
                    isHidden && 'opacity-50'
                  )}
                >
                  {onOpen ? (
                    <button
                      type="button"
                      aria-label={`Open ${label}`}
                      title={`Open ${label} in the form`}
                      onClick={() => onOpen(key)}
                      className="rounded-sm font-medium focus-visible:outline-none focus-visible:ring-2"
                    >
                      {label}
                    </button>
                  ) : (
                    label
                  )}
                  {detail && (
                    <span
                      className={cn(
                        'ml-1.5 font-normal tabular-nums',
                        !theme && 'text-neutral-400'
                      )}
                      style={mutedStyle}
                    >
                      {detail}
                    </span>
                  )}
                  {sweep && <SweepIndicator sweep={sweep} theme={theme} />}
                  {warning && (
                    <span title={warning} className="ml-1.5 inline-flex align-[-2px]">
                      <RiErrorWarningLine aria-hidden className="size-3.5 text-amber-500" />
                      <span className="sr-only">{warning}</span>
                    </span>
                  )}
                </span>
                {onFocus && (
                  <button
                    type="button"
                    aria-label={`Focus on ${label} ${noun}`}
                    title={focusTitle(noun, isHidden, focusDisabled)}
                    disabled={isHidden || focusDisabled}
                    onClick={() => onFocus(key)}
                    className={cn(
                      'inline-flex size-6 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 disabled:opacity-30',
                      !(isHidden || focusDisabled) && hoverClass
                    )}
                    style={mutedStyle}
                  >
                    <RiFocus3Line className={cn('size-3.5', !theme && 'text-neutral-500')} />
                  </button>
                )}
                <button
                  type="button"
                  aria-label={`${isHidden ? 'Show' : 'Hide'} ${label} ${noun}`}
                  aria-pressed={isHidden}
                  onClick={() => onToggle?.(key)}
                  className={cn(
                    'inline-flex size-6 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2',
                    hoverClass
                  )}
                  style={mutedStyle}
                >
                  <EyeIcon className={cn('size-3.5', !theme && 'text-neutral-500')} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}

/** The sweep's configuration count; its tooltip lists each swept parameter's values, the previewed one in bold. */
function SweepIndicator({
  sweep: { count, lines },
  theme,
}: {
  sweep: ISweepIndicator;
  theme?: ViewerTheme | null;
}) {
  return (
    <Tooltip delayDuration={150}>
      <TooltipTrigger asChild>
        {/* Not a button: it has no action, so a click on it does nothing, and the name's navigation is a sibling. */}
        <span
          role="note"
          // biome-ignore lint/a11y/noNoninteractiveTabindex: focusable so keyboard users reach the tooltip
          tabIndex={0}
          aria-label={`Parameter sweep, ${count} configurations`}
          className={cn(
            'ml-1.5 inline-flex cursor-default items-center gap-0.5 rounded-sm align-[-1px] text-[11px] font-normal tabular-nums focus-visible:outline-none focus-visible:ring-2',
            !theme && 'text-neutral-400'
          )}
          style={theme ? { color: theme.mutedForeground } : undefined}
        >
          <RiStackLine aria-hidden className="size-3" />
          {count.toLocaleString()}
        </span>
      </TooltipTrigger>
      <TooltipContent
        align="start"
        side="right"
        sideOffset={8}
        showArrow={false}
        className="max-w-72 rounded-xl border border-neutral-200 bg-white p-3 text-left text-neutral-800 shadow-xl"
      >
        <p className="mb-1.5 text-xs font-medium text-primary-9">Parameter sweep</p>
        <ul className="flex flex-col gap-1 text-xs">
          {lines.map(({ label, values, selected }) => (
            <li key={label}>
              {label}:{' '}
              {values.map((value, index) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: values repeat, the order is fixed
                <span key={index}>
                  {index > 0 && ' / '}
                  <span
                    className={index === selected ? 'font-bold text-primary-9' : 'text-neutral-500'}
                    aria-current={index === selected ? 'true' : undefined}
                  >
                    {value}
                  </span>
                </span>
              ))}
            </li>
          ))}
        </ul>
        {lines.length > 1 && (
          <p className="mt-1.5 text-[11px] text-neutral-500">
            {count.toLocaleString()} configurations in total
          </p>
        )}
        <p className="mt-1.5 text-[11px] text-neutral-500">Bold: currently previewing</p>
      </TooltipContent>
    </Tooltip>
  );
}
