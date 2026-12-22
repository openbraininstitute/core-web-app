'use client';
// beui.dev/components/blocks/morphing-tabs — trimmed to a fixed-order rail with mounted panels

import {
  animate as animateValue,
  type MotionValue,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from 'motion/react';
import {
  type KeyboardEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import { Tooltip, TooltipContent, TooltipTrigger } from '@/ui/molecules/tooltip';
import { cn } from '@/utils/css-class';

export type MorphingTabsItem = {
  id: string;
  label: string;
  icon?: ReactNode;
  content: ReactNode;
  disabled?: boolean;
  /** Shown on hover. Sits outside the button, so it also works while disabled. */
  tooltip?: ReactNode;
  /** E2E handle on the tab button. */
  testId?: string;
};

export type MorphingTabsClassNames = {
  root?: string;
  rail?: string;
  tab?: string;
  activeTab?: string;
  icon?: string;
  label?: string;
  railStart?: string;
  railCenter?: string;
  railEnd?: string;
  content?: string;
  panel?: string;
  tooltip?: string;
  tooltipArrow?: string;
};

export interface MorphingTabsProps {
  items: MorphingTabsItem[];
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (id: string | null) => void;
  /**
   * Where on the rail the tabs sit. Default `start`; `end` leaves the start free;
   * `center` puts them in the middle, the centre slot moving to the end.
   */
  tabsAlign?: 'start' | 'end' | 'center';
  /** Rail-level leading content (e.g. a breadcrumb), in the rail row above the panel's top edge. */
  railStart?: ReactNode;
  /** Rail-level content centred in the rail row. */
  railCenter?: ReactNode;
  /** Rail-level trailing content after the tabs (e.g. a close button). */
  railEnd?: ReactNode;
  /**
   * Folds the rail away, tabs and slots with it, so the panel takes the whole
   * surface: for a view inside that wants the room. Animated either way.
   */
  railCollapsed?: boolean;
  /**
   * No white surface under the panel, which then sits on the page: the tabs are
   * pills over it, the active one white as the boxes in the panel are.
   */
  surfaceless?: boolean;
  /**
   * Surfaceless, the whole rail in one long white pill, left to right: what the start and centre slots hold and the
   * tabs alike (a workflow's top bar, the user asked).
   */
  railPill?: boolean;
  /**
   * In the rail's pill, the tabs as the project toolbar's are (the user asked): words alone, grey, the active one navy
   * with a bar under it, rather than a shared pill with the active one raised white.
   */
  toolbarTabs?: boolean;
  ariaLabel?: string;
  className?: string;
  classNames?: MorphingTabsClassNames;
}

// The widest a tab may be, and the narrowest it may shrink to before the label
// stops reading. Within them a tab is as wide as the longest label needs. See
// `tabWidth` in MorphingTabs.
const MAX_TAB_WIDTH = 232;
const MIN_TAB_WIDTH = 132;
const TAB_HEIGHT = 48;
const TAB_RADIUS = 24;
const RAIL_HEIGHT = 48;
/** The pill the tabs share without a surface; the rail's room under it is for the raised tab's shadow. */
const SHARED_PILL_HEIGHT = TAB_HEIGHT - 8;
const SURFACE_INSET = 4;
const LIQUID_JOIN = 24;
const PANEL_RADIUS = 28;
const RAIL_GAP = 16;
/** Half the hairline, so the stroke sits fully inside the clipped root. */
const SURFACE_EDGE = 0.5;
/** Critically damped: the surface glides to the active tab and never rebounds. */
const SPRING_GLIDE = { stiffness: 700, damping: 50, mass: 0.5 } as const;
/**
 * The rail folding away or back, timed to slide with whatever asked for it: in
 * Tailwind's `ease-in-out`, a slide's own, so what drops as it goes keeps level.
 */
const FOLD = { duration: 0.5, ease: [0.4, 0, 0.2, 1] } as const;
/** The panel's move as the rail folds: the fold's timing, played by the compositor. */
const SHIFT = {
  id: 'morphing-tabs-shift',
  duration: FOLD.duration * 1000,
  easing: `cubic-bezier(${FOLD.ease.join(', ')})`,
};

function safeId(value: string) {
  return value.replace(/[^a-zA-Z0-9_-]/g, '-');
}

/**
 * `fold` runs from 0, the rail out, to 1, folded away: the panel's top edge
 * rises with the rail, the notch sinks into it, and the top corners round out
 * to the panel's own radius once there is no tab beside them.
 */
function liquidTabPath(
  tabLeft: number,
  surfaceWidth: number,
  surfaceHeight: number,
  tabWidth: number,
  fold = 0
) {
  const open = 1 - fold;
  const panelLeft = SURFACE_INSET;
  const panelRight = surfaceWidth - SURFACE_INSET;
  const panelBottom = Math.max(RAIL_HEIGHT + PANEL_RADIUS * 2, surfaceHeight - SURFACE_EDGE);
  const left = Math.max(panelLeft, Math.min(panelRight - tabWidth, tabLeft));
  const right = left + tabWidth;
  const bottom = SURFACE_EDGE + (RAIL_HEIGHT - SURFACE_EDGE) * open;
  const restingTop = Math.max(SURFACE_EDGE, RAIL_HEIGHT - TAB_HEIGHT);
  const top = bottom + (restingTop - bottom) * open;
  const tabRadius = TAB_RADIUS * open;
  const leftJoin = Math.max(panelLeft, left - LIQUID_JOIN);
  const rightJoin = Math.min(panelRight, right + LIQUID_JOIN);
  const leftDepth = Math.min(LIQUID_JOIN, left - leftJoin) * open;
  const rightDepth = Math.min(LIQUID_JOIN, rightJoin - right) * open;
  const leftControl = leftDepth * 0.55;
  const rightControl = rightDepth * 0.55;
  const leftResting = Math.min(PANEL_RADIUS, leftJoin - panelLeft);
  const rightResting = Math.min(PANEL_RADIUS, panelRight - rightJoin);
  const leftPanelRadius = leftResting + (PANEL_RADIUS - leftResting) * fold;
  const rightPanelRadius = rightResting + (PANEL_RADIUS - rightResting) * fold;
  // The notch kept between the top corners' arcs: folding rounds out a corner
  // the tab sat in, and the notch, flattening into the edge, would otherwise
  // run on past the curve and stick out of it. At rest it lies there already.
  const lo = panelLeft + leftPanelRadius;
  const hi = panelRight - rightPanelRadius;
  const x = (value: number) => Math.min(hi, Math.max(lo, value));

  return [
    `M${panelLeft} ${bottom + leftPanelRadius}`,
    `Q${panelLeft} ${bottom} ${panelLeft + leftPanelRadius} ${bottom}`,
    `H${x(leftJoin)}`,
    `C${x(leftJoin + leftControl)} ${bottom} ${x(left)} ${bottom - leftDepth + leftControl} ${x(left)} ${bottom - leftDepth}`,
    `V${top + tabRadius}`,
    `Q${x(left)} ${top} ${x(left + tabRadius)} ${top}`,
    `H${x(right - tabRadius)}`,
    `Q${x(right)} ${top} ${x(right)} ${top + tabRadius}`,
    `V${bottom - rightDepth}`,
    `C${x(right)} ${bottom - rightDepth + rightControl} ${x(rightJoin - rightControl)} ${bottom} ${x(rightJoin)} ${bottom}`,
    `H${panelRight - rightPanelRadius}`,
    `Q${panelRight} ${bottom} ${panelRight} ${bottom + rightPanelRadius}`,
    `V${panelBottom - PANEL_RADIUS}`,
    `Q${panelRight} ${panelBottom} ${panelRight - PANEL_RADIUS} ${panelBottom}`,
    `H${panelLeft + PANEL_RADIUS}`,
    `Q${panelLeft} ${panelBottom} ${panelLeft} ${panelBottom - PANEL_RADIUS}`,
    'Z',
  ].join(' ');
}

/** The panel and the notch of the active tab, as one shape that follows `left` and `fold`. */
function LiquidSurface({
  left,
  fold,
  surfaceWidth,
  surfaceHeight,
  tabWidth,
  className,
}: {
  left: MotionValue<number>;
  fold: MotionValue<number>;
  surfaceWidth: number;
  surfaceHeight: number;
  tabWidth: number;
  className?: string;
}) {
  const path = useTransform([left, fold], ([value, folded]: number[]) =>
    liquidTabPath(value, surfaceWidth, surfaceHeight, tabWidth, folded)
  );
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox={`0 0 ${surfaceWidth} ${surfaceHeight}`}
      preserveAspectRatio="none"
      // the surface is the panel: white fill, hairline edge, under the content (z-0)
      className={cn('pointer-events-none absolute inset-0 z-0 h-full w-full text-white', className)}
    >
      <motion.path
        d={path}
        fill="currentColor"
        className="stroke-neutral-2"
        strokeWidth={1}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function TabTooltip({
  tooltip,
  className,
  arrowClassName,
  children,
}: {
  tooltip?: ReactNode;
  className?: string;
  arrowClassName?: string;
  children: ReactNode;
}) {
  if (!tooltip) return children;

  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent
        avoidCollisions
        side="bottom"
        sideOffset={3}
        align="start"
        className={className}
        arrowClassName={arrowClassName}
      >
        {tooltip}
      </TooltipContent>
    </Tooltip>
  );
}

/**
 * The narrowest layout that fits: the rail cannot scroll (the surface is one continuous shape, its
 * notch has to stay over the tab that cut it), so slots shrink in this order of sacrifice:
 *   1. the width the longest label needs, down to a floor where a truncated label still reads;
 *   2. the gap between slots, so the floor survives one panel narrower;
 *   3. the floor itself — a cramped tab is still tappable, a clipped one is not reachable.
 */
function fitTabs(count: number, inner: number, gap: number, widest: number) {
  const floor = Math.min(MIN_TAB_WIDTH, widest);
  if (inner <= 0 || count === 0) return { tabWidth: widest, slotGap: gap };
  const widthAt = (g: number) => Math.floor((inner - g * (count - 1)) / count);

  if (widthAt(gap) >= floor) {
    return { tabWidth: Math.min(widest, widthAt(gap)), slotGap: gap };
  }
  if (count > 1 && widthAt(0) >= floor) {
    const fitted = Math.floor((inner - floor * count) / (count - 1));
    return { tabWidth: floor, slotGap: Math.max(0, fitted) };
  }
  return { tabWidth: Math.max(0, widthAt(0)), slotGap: 0 };
}

/**
 * What a tab needs to show its label in full: everything before the label, the label at its own
 * width (`scrollWidth`, which a truncated label still reports in full), and the padding after it.
 * `scrollWidth` is a whole number that can round the text's width down, which at some zooms left
 * the label a fraction of a pixel short and cut it to an ellipsis; a pixel either side covers it.
 */
function labelledWidth(button: HTMLElement, label: HTMLElement) {
  const after = Number.parseFloat(getComputedStyle(button).paddingRight) || 0;
  return Math.ceil(label.offsetLeft + label.scrollWidth + after) + 2;
}

export function MorphingTabs({
  items,
  value,
  defaultValue,
  onValueChange,
  tabsAlign = 'start',
  railStart,
  railCenter,
  railEnd,
  railCollapsed = false,
  surfaceless = false,
  railPill = false,
  toolbarTabs = false,
  ariaLabel = 'Tabs',
  className,
  classNames,
}: MorphingTabsProps) {
  const reduce = Boolean(useReducedMotion());
  const hasEnd = Boolean(railEnd);
  // What the rail takes from the panel, and centres what is beside the tabs in.
  const railRoom = surfaceless ? SHARED_PILL_HEIGHT : RAIL_HEIGHT;
  const uid = useId();

  // 0 with the rail out, 1 folded away; the rail's clip and the surface's top
  // edge both follow it, and the panel rises with them. Nothing is laid out as
  // it runs: the panel takes its new top at once and the compositor moves it
  // there from the old one, in time with whatever asked however busy the page.
  // Both start before paint, in the frame that asked.
  const fold = useMotionValue(railCollapsed ? 1 : 0);
  useLayoutEffect(() => {
    const controls = animateValue(fold, railCollapsed ? 1 : 0, reduce ? { duration: 0 } : FOLD);
    return () => controls.stop();
  }, [railCollapsed, fold, reduce]);
  // Unclipped at rest: a clip would make the rail a stacking context, under the panel.
  const railClip = useTransform(fold, (folded) =>
    folded > 0 ? `inset(0 0 ${folded * RAIL_HEIGHT}px 0)` : 'none'
  );
  const railOpacity = useTransform(fold, [0, 0.6], [1, 0]);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const shifted = useRef(railCollapsed);
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (shifted.current === railCollapsed || !panel) return;
    shifted.current = railCollapsed;
    if (reduce) return;
    // From wherever a move still under way has got it to.
    const under = new DOMMatrix(getComputedStyle(panel).transform).m42;
    for (const animation of panel.getAnimations()) {
      if (animation.id === SHIFT.id) animation.cancel();
    }
    const from = (railCollapsed ? railRoom : -railRoom) + under;
    panel.animate([{ transform: `translateY(${from}px)` }, { transform: 'none' }], SHIFT);
  }, [railCollapsed, railRoom, reduce]);

  const [internalValue, setInternalValue] = useState<string | null>(
    defaultValue ?? items[0]?.id ?? null
  );
  const controlled = value !== undefined;
  const currentValue = controlled ? (value ?? null) : internalValue;

  const rootRef = useRef<HTMLDivElement | null>(null);
  const railRef = useRef<HTMLDivElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const tabButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const tabLabelRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  // `labelled`: the widest any tab needs for its label, 0 until measured
  const [surface, setSurface] = useState({ width: 0, height: 0, gap: 12, end: 0, labelled: 0 });
  const [placed, setPlaced] = useState(false);
  const surfaceLeft = useMotionValue(SURFACE_INSET);

  const firstEnabledItem = items.find((item) => !item.disabled) ?? items[0] ?? null;
  const activeItem = items.find((item) => item.id === currentValue) ?? firstEnabledItem;
  const activeId = activeItem?.id ?? null;

  // the end slot takes its own width (plus a gap) off the room the tabs fit into
  const endReserve = surface.end > 0 ? surface.end + RAIL_GAP : 0;
  const { tabWidth, slotGap } = fitTabs(
    items.length,
    surface.width - SURFACE_INSET * 2 - endReserve,
    // Without a surface the tabs meet, on one pill.
    surfaceless ? 0 : surface.gap,
    surface.labelled > 0 ? Math.min(MAX_TAB_WIDTH, surface.labelled) : MAX_TAB_WIDTH
  );
  const tabsWidth = items.length * tabWidth + Math.max(0, items.length - 1) * slotGap;
  // tabs hug the end of the rail (before the end slot) when aligned there
  const slotStart =
    SURFACE_INSET +
    (tabsAlign === 'end'
      ? Math.max(0, surface.width - SURFACE_INSET * 2 - endReserve - tabsWidth)
      : tabsAlign === 'center'
        ? Math.max(0, Math.round((surface.width - tabsWidth) / 2) - SURFACE_INSET)
        : 0);
  const slotLeft = (index: number) => slotStart + index * (tabWidth + slotGap);
  // start / centre slots stop short of the tabs when they sit at the end, so they never collide
  const railRight =
    tabsAlign !== 'start' && surface.width > 0
      ? surface.width - slotStart + RAIL_GAP
      : SURFACE_INSET + endReserve;

  const labelKey = items.map((item) => item.label).join('\n');

  // biome-ignore lint/correctness/useExhaustiveDependencies: a renamed tab is measured again
  useLayoutEffect(() => {
    const root = rootRef.current;
    const rail = railRef.current;
    if (!root || !rail) return;

    const measure = () => {
      const gap = Number.parseFloat(getComputedStyle(rail).columnGap);
      let labelled = 0;
      for (const [id, label] of Object.entries(tabLabelRefs.current)) {
        const button = tabButtonRefs.current[id];
        if (button && label) labelled = Math.max(labelled, labelledWidth(button, label));
      }
      setSurface({
        width: root.clientWidth,
        height: root.clientHeight,
        gap: Number.isFinite(gap) ? gap : 12,
        end: hasEnd ? (endRef.current?.offsetWidth ?? 0) : 0,
        labelled,
      });
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    if (endRef.current) observer.observe(endRef.current);
    // a label resizes when its web font arrives
    for (const label of Object.values(tabLabelRefs.current)) {
      if (label) observer.observe(label);
    }
    return () => observer.disconnect();
  }, [hasEnd, labelKey]);

  const setActive = useCallback(
    (id: string | null) => {
      if (id && items.find((item) => item.id === id)?.disabled) return;
      if (!controlled) setInternalValue(id);
      onValueChange?.(id);
    },
    [controlled, items, onValueChange]
  );

  // a value that names no tab (or none yet) falls back to the first enabled one
  useEffect(() => {
    if (firstEnabledItem && !items.some((item) => item.id === currentValue)) {
      setActive(firstEnabledItem.id);
    }
  }, [currentValue, firstEnabledItem, items, setActive]);

  const activeIndex = activeId ? items.findIndex((item) => item.id === activeId) : -1;
  const activeLeft = activeIndex < 0 ? null : slotLeft(activeIndex);

  useLayoutEffect(() => {
    if (activeLeft === null || surface.width === 0) return;
    // first measured layout: sit on the active tab instead of gliding in from the rail's start
    if (!placed) {
      surfaceLeft.set(activeLeft);
      setPlaced(true);
      return;
    }
    const controls = animateValue(surfaceLeft, activeLeft, reduce ? { duration: 0 } : SPRING_GLIDE);
    return () => controls.stop();
  }, [activeLeft, placed, reduce, surface.width, surfaceLeft]);

  const handleTabKeyDown = (index: number, event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const direction = event.key === 'ArrowLeft' ? -1 : 1;
    const nextId = items[(index + direction + items.length) % items.length].id;
    setActive(nextId);
    requestAnimationFrame(() => tabButtonRefs.current[nextId]?.focus());
  };

  if (!items.length) return null;

  return (
    <div
      ref={rootRef}
      className={cn(
        'relative isolate flex min-h-0 min-w-0 flex-col overflow-hidden bg-transparent text-[#181818]',
        classNames?.root,
        className
      )}
    >
      {placed && !surfaceless && surface.width > SURFACE_INSET * 2 ? (
        <LiquidSurface
          left={surfaceLeft}
          fold={fold}
          surfaceWidth={surface.width}
          surfaceHeight={surface.height}
          tabWidth={tabWidth}
          className={classNames?.activeTab}
        />
      ) : null}

      {/* Clipped as it folds, so the panel's rising edge reads as covering it. */}
      <motion.div
        className="absolute inset-x-0 top-0 overflow-hidden"
        style={{ height: RAIL_HEIGHT, clipPath: railClip, opacity: railOpacity }}
        inert={railCollapsed || undefined}
      >
        <div
          ref={railRef}
          role="tablist"
          aria-label={ariaLabel}
          aria-orientation="horizontal"
          className={cn('relative z-30 flex h-full gap-3 md:gap-4', classNames?.rail)}
        >
          {surfaceless && railPill && (
            // the rail's own pill, under the slots and the tabs, edged as the boxes in the panel are
            <span
              aria-hidden
              className="ring-primary-9/5 absolute top-0 rounded-full bg-white shadow-[inset_0_1px_0_rgb(255_255_255/0.9),0_4px_12px_-6px_rgb(0_39_102/0.08),0_1px_2px_rgb(0_39_102/0.04)] ring-1"
              style={{ left: SURFACE_INSET, right: SURFACE_INSET, height: SHARED_PILL_HEIGHT }}
            />
          )}
          {surfaceless && !toolbarTabs && (
            // The one pill the tabs share, the active one raised white inside it.
            <span
              aria-hidden
              className={cn(
                'absolute top-0 rounded-full',
                railPill ? 'bg-[#f1f3f7]' : 'bg-white/60'
              )}
              style={{ left: slotStart, width: tabsWidth, height: SHARED_PILL_HEIGHT }}
            />
          )}
          {items.map((item, index) => {
            const isActive = item.id === activeId;

            return (
              <div
                key={item.id}
                style={{
                  zIndex: isActive ? 20 : 1,
                  transform: `translate3d(${slotLeft(index)}px, 0, 0)`,
                }}
                className={cn(
                  'group absolute top-0 left-0 flex items-stretch select-none',
                  item.disabled ? 'cursor-not-allowed' : 'cursor-pointer'
                )}
              >
                <TabTooltip
                  tooltip={item.tooltip}
                  className={classNames?.tooltip}
                  arrowClassName={classNames?.tooltipArrow}
                >
                  <div
                    style={{ width: tabWidth, height: TAB_HEIGHT }}
                    className="relative flex items-stretch"
                  >
                    {toolbarTabs ? (
                      // the toolbar's bar under the active one, at the pill's foot; a lighter one under one pointed at
                      <span
                        aria-hidden
                        className={cn(
                          'absolute inset-x-4 h-[3px] rounded-t-full transition-transform duration-200',
                          isActive
                            ? 'bg-primary-9'
                            : 'bg-primary-3 scale-x-0 group-hover:scale-x-100'
                        )}
                        style={{ top: SHARED_PILL_HEIGHT - 3 }}
                      />
                    ) : !isActive || surfaceless ? (
                      <span
                        aria-hidden
                        className={cn(
                          'absolute transition-colors duration-200',
                          !surfaceless
                            ? 'inset-x-0 top-0 bottom-2 rounded-[1.25rem] bg-[oklch(0.984_0.003_247.858)] group-hover:bg-[oklch(0.929_0.013_255.508)]'
                            : // inside the shared pill, clear of its border
                              cn(
                                'inset-x-[3px] top-[3px] bottom-[11px] rounded-full',
                                isActive
                                  ? 'bg-white shadow-[0_2px_6px_-2px_rgb(0_39_102/0.18),0_1px_2px_rgb(0_39_102/0.08)] ring-1 ring-primary-9/5'
                                  : 'group-hover:bg-[oklch(0.929_0.013_255.508)]'
                              )
                        )}
                      />
                    ) : null}

                    <button
                      ref={(node) => {
                        tabButtonRefs.current[item.id] = node;
                      }}
                      id={`${uid}-tab-${safeId(item.id)}`}
                      data-testid={item.testId}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-controls={`${uid}-panel`}
                      aria-disabled={item.disabled || undefined}
                      tabIndex={isActive ? 0 : -1}
                      disabled={item.disabled}
                      onClick={() => setActive(item.id)}
                      onKeyDown={(event) => handleTabKeyDown(index, event)}
                      className={cn(
                        'group relative z-10 flex h-full w-full min-w-0 items-center gap-2 overflow-hidden rounded-t-[1.5rem] px-3 text-left outline-none transition-colors',
                        toolbarTabs
                          ? cn(
                              'pb-2 justify-center',
                              isActive
                                ? 'text-primary-9 font-semibold'
                                : 'text-neutral-600 hover:text-primary-9'
                            )
                          : isActive
                            ? cn('text-primary-8', surfaceless && 'pb-2')
                            : 'pb-2 text-neutral-4 hover:text-[#181818]',
                        item.disabled && 'cursor-not-allowed opacity-60 hover:text-neutral-4',
                        classNames?.tab
                      )}
                    >
                      {/* keyboard focus ring; open at the bottom while active so it
                          does not cut across the tab's join with the panel */}
                      <span
                        aria-hidden
                        className={cn(
                          'pointer-events-none absolute inset-x-1 top-1 opacity-0 transition-opacity group-focus-visible:opacity-100',
                          isActive && !surfaceless
                            ? 'bottom-0 rounded-t-[1.25rem] border-x-2 border-t-2 border-black/20'
                            : 'bottom-2 rounded-[1rem] border-2 border-black/20'
                        )}
                      />
                      {item.icon && !toolbarTabs ? (
                        <span
                          aria-hidden
                          className={cn(
                            'grid size-8 shrink-0 place-items-center rounded-full transition-colors',
                            isActive
                              ? 'bg-primary-8 text-white'
                              : 'bg-[oklch(0.968_0.007_247.896)] text-neutral-4',
                            classNames?.icon
                          )}
                        >
                          {item.icon}
                        </span>
                      ) : null}
                      <span
                        ref={(node) => {
                          tabLabelRefs.current[item.id] = node;
                        }}
                        className={cn(
                          toolbarTabs
                            ? 'min-w-0 truncate whitespace-nowrap text-[14px] leading-[normal]'
                            : 'min-w-0 truncate whitespace-nowrap text-lg font-medium leading-[normal] tracking-[-0.01em]',
                          classNames?.label
                        )}
                      >
                        {item.label}
                      </span>
                    </button>
                  </div>
                </TabTooltip>
              </div>
            );
          })}
          {railStart || railCenter ? (
            // flex, not a fixed grid: the start slot and the centre slot both shrink
            // (min-w-0, proportionally to their content) before either can reach the tabs
            <div
              data-slot="morphing-tabs-rail-slots"
              className="pointer-events-none absolute z-30 flex items-center gap-4 overflow-hidden"
              // in the rail's pill, clear of its rounded end
              style={{
                left: SURFACE_INSET + (railPill ? 14 : 0),
                right: railRight,
                top: 0,
                height: railRoom,
              }}
            >
              <div className={cn('flex min-w-0 [&>*]:pointer-events-auto', classNames?.railStart)}>
                {railStart}
              </div>
              {/* flex-auto grows into all the space between start and tabs (and still shrinks with start), so the capped child is centred in it */}
              {tabsAlign !== 'center' && (
                <div className="flex min-w-0 flex-auto justify-center">
                  <div
                    className={cn(
                      'flex min-w-0 max-w-[min(32rem,100%)] [&>*]:pointer-events-auto',
                      classNames?.railCenter
                    )}
                  >
                    {railCenter}
                  </div>
                </div>
              )}
            </div>
          ) : null}
          {tabsAlign === 'center' && railCenter ? (
            // The tabs have the middle: the centre slot goes past them, to the end.
            <div
              data-slot="morphing-tabs-rail-center"
              className="pointer-events-none absolute z-30 flex items-center justify-end overflow-hidden"
              style={{
                left: slotStart + tabsWidth + RAIL_GAP,
                right: SURFACE_INSET + endReserve,
                top: 0,
                height: railRoom,
              }}
            >
              <div
                className={cn(
                  'flex min-w-0 max-w-[min(32rem,100%)] [&>*]:pointer-events-auto',
                  classNames?.railCenter
                )}
              >
                {railCenter}
              </div>
            </div>
          ) : null}
          {railEnd ? (
            <div
              ref={endRef}
              data-slot="morphing-tabs-rail-end"
              className={cn('absolute z-30 flex items-center', classNames?.railEnd)}
              style={{ right: SURFACE_INSET, top: 0, height: railRoom }}
            >
              {railEnd}
            </div>
          ) : null}
        </div>
      </motion.div>

      <div
        ref={panelRef}
        id={`${uid}-panel`}
        role="tabpanel"
        aria-labelledby={`${uid}-tab-${safeId(activeId ?? 'empty')}`}
        style={{ marginTop: railCollapsed ? 0 : railRoom }}
        className={cn(
          'relative z-20 mx-1 flex min-h-0 flex-1 flex-col overflow-hidden rounded-[1.75rem] text-[#181818]',
          classNames?.content
        )}
      >
        {/* every panel stays mounted (editor state survives a tab switch); inactive ones hide */}
        {items.map((item) => (
          <div
            key={item.id}
            className={cn(
              'min-h-0 flex-1 flex-col',
              item.id === activeId ? 'flex' : 'hidden',
              classNames?.panel
            )}
          >
            {item.content}
          </div>
        ))}
      </div>
    </div>
  );
}
