'use client';

/**
 * scrollable list (vertical) or row (horizontal) with arrow controls instead of a scrollbar.
 * arrows overlay the scroll area with a glass effect and show only where there is more to see.
 */

import {
  RiArrowDropDownLine,
  RiArrowDropUpLine,
  RiArrowLeftSLine,
  RiArrowRightSLine,
} from '@remixicon/react';
import {
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { Button } from '@/ui/molecules/button';
import { cn } from '@/utils/css-class';

export const SCROLLABLE_LIST_DEFAULTS = {
  visibleItemCount: 5,
  itemHeightPx: 44,
  itemGapPx: 8,
  scrollEdgeThresholdPx: 1,
} as const;

/** share of the row's visible width one arrow click scrolls a ScrollableRow by */
const ROW_STEP_SHARE = 0.7;

const ScrollDirection = { Up: 'up', Down: 'down', Left: 'left', Right: 'right' } as const;
type TScrollDirection = (typeof ScrollDirection)[keyof typeof ScrollDirection];

const Axis = { Vertical: 'vertical', Horizontal: 'horizontal' } as const;
type TAxis = (typeof Axis)[keyof typeof Axis];

export type TScrollableListConfig = {
  /** max rows visible before scrolling activates */
  visibleItemCount?: number;
  /** expected row height in px (used for viewport + scroll step sizing) */
  itemHeightPx?: number;
  /** vertical gap between rows in px */
  itemGapPx?: number;
  /** px scrolled per arrow click; defaults to `itemHeightPx + itemGapPx` */
  scrollStepPx?: number;
  /** scroll offset tolerance when deciding if up/down scrolling is available */
  scrollEdgeThresholdPx?: number;
};

function getScrollListMaxHeight({
  visibleItemCount,
  itemHeightPx,
  itemGapPx,
}: Required<Pick<TScrollableListConfig, 'visibleItemCount' | 'itemHeightPx' | 'itemGapPx'>>) {
  return visibleItemCount * itemHeightPx + (visibleItemCount - 1) * itemGapPx;
}

/**
 * whether `scrollRef` can scroll back (up / left) and forward (down / right) along `axis`;
 * re-read on scroll and whenever the box or its content changes size
 */
function useScrollEdges({
  scrollRef,
  contentRef,
  axis,
  enabled,
  thresholdPx,
}: {
  scrollRef: RefObject<HTMLDivElement | null>;
  contentRef: RefObject<HTMLDivElement | null>;
  axis: TAxis;
  enabled: boolean;
  thresholdPx: number;
}) {
  const [canBack, setCanBack] = useState(false);
  const [canForward, setCanForward] = useState(false);

  const update = useCallback(() => {
    const element = scrollRef.current;
    if (!element || !enabled) {
      setCanBack(false);
      setCanForward(false);
      return;
    }
    const vertical = axis === Axis.Vertical;
    const offset = vertical ? element.scrollTop : element.scrollLeft;
    const visible = vertical ? element.clientHeight : element.clientWidth;
    const total = vertical ? element.scrollHeight : element.scrollWidth;
    setCanBack(offset > thresholdPx);
    setCanForward(offset + visible < total - thresholdPx);
  }, [axis, enabled, scrollRef, thresholdPx]);

  useLayoutEffect(() => {
    update();
  }, [update]);

  useEffect(() => {
    const scrollElement = scrollRef.current;
    const contentElement = contentRef.current;
    if (!scrollElement) {
      return undefined;
    }

    scrollElement.addEventListener('scroll', update, { passive: true });

    const resizeObserver = new ResizeObserver(update);
    resizeObserver.observe(scrollElement);
    if (contentElement) {
      resizeObserver.observe(contentElement);
    }

    return () => {
      scrollElement.removeEventListener('scroll', update);
      resizeObserver.disconnect();
    };
  }, [contentRef, scrollRef, update]);

  return { canBack, canForward };
}

const EDGE_SHADOW: Record<TScrollDirection, string> = {
  up: 'inset-x-0 top-0 h-12 bg-linear-to-b from-black/10 via-black/4 to-transparent rounded-t-md',
  down: 'inset-x-0 bottom-0 h-12 bg-linear-to-t from-black/10 via-black/4 to-transparent rounded-b-md',
  left: 'inset-y-0 left-0 w-10 bg-linear-to-r from-black/8 via-black/3 to-transparent rounded-l-full',
  right:
    'inset-y-0 right-0 w-10 bg-linear-to-l from-black/8 via-black/3 to-transparent rounded-r-full',
};

type TScrollEdgeShadowProps = {
  direction: TScrollDirection;
  visible: boolean;
};

function ScrollableListEdgeShadow({ direction, visible }: TScrollEdgeShadowProps) {
  return (
    <div
      aria-hidden
      className={cn(
        'pointer-events-none absolute z-5 transition-opacity duration-200',
        EDGE_SHADOW[direction],
        visible ? 'opacity-100' : 'opacity-0'
      )}
    />
  );
}

const ARROW = {
  up: { Icon: RiArrowDropUpLine, place: 'inset-x-0 top-1.5 justify-center', label: 'Scroll up' },
  down: {
    Icon: RiArrowDropDownLine,
    place: 'inset-x-0 bottom-1.5 justify-center',
    label: 'Scroll down',
  },
  left: { Icon: RiArrowLeftSLine, place: 'inset-y-0 left-0 items-center', label: 'Scroll left' },
  right: {
    Icon: RiArrowRightSLine,
    place: 'inset-y-0 right-0 items-center',
    label: 'Scroll right',
  },
} as const satisfies Record<TScrollDirection, { Icon: unknown; place: string; label: string }>;

type TScrollArrowProps = {
  direction: TScrollDirection;
  visible: boolean;
  onClick: () => void;
};

function ScrollableListArrow({ direction, visible, onClick }: TScrollArrowProps) {
  const { Icon, place, label } = ARROW[direction];
  const horizontal = direction === ScrollDirection.Left || direction === ScrollDirection.Right;

  return (
    <div
      className={cn(
        'pointer-events-none absolute z-10 flex transition-opacity duration-200',
        place,
        visible ? 'opacity-100' : 'opacity-0'
      )}
    >
      <Button
        type="button"
        rounded
        variant="icon"
        size="sm"
        disabled={!visible}
        onClick={onClick}
        aria-label={label}
        aria-hidden={!visible}
        tabIndex={visible ? 0 : -1}
        className={cn(
          'pointer-events-auto border border-neutral-2/80 bg-white/75 text-gray-400 shadow-xs backdrop-blur-sm',
          'hover:border-gray-300 hover:bg-white/90 hover:text-primary-9',
          horizontal ? 'size-6' : 'size-8',
          !visible && 'pointer-events-none'
        )}
      >
        <Icon className={horizontal ? 'size-4!' : 'size-5!'} aria-hidden />
      </Button>
    </div>
  );
}

type TScrollableListProps = TScrollableListConfig & {
  itemCount: number;
  children: React.ReactNode;
  className?: string;
};

export function ScrollableList({
  itemCount,
  children,
  className,
  visibleItemCount = SCROLLABLE_LIST_DEFAULTS.visibleItemCount,
  itemHeightPx = SCROLLABLE_LIST_DEFAULTS.itemHeightPx,
  itemGapPx = SCROLLABLE_LIST_DEFAULTS.itemGapPx,
  scrollStepPx,
  scrollEdgeThresholdPx = SCROLLABLE_LIST_DEFAULTS.scrollEdgeThresholdPx,
}: TScrollableListProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  const resolvedScrollStepPx = scrollStepPx ?? itemHeightPx + itemGapPx;
  const scrollListMaxHeight = useMemo(
    () => getScrollListMaxHeight({ visibleItemCount, itemHeightPx, itemGapPx }),
    [itemGapPx, itemHeightPx, visibleItemCount]
  );
  const isScrollable = itemCount > visibleItemCount;
  const { canBack: canScrollUp, canForward: canScrollDown } = useScrollEdges({
    scrollRef,
    contentRef,
    axis: Axis.Vertical,
    enabled: isScrollable,
    thresholdPx: scrollEdgeThresholdPx,
  });

  const scrollByDirection = (direction: 'up' | 'down') => {
    scrollRef.current?.scrollBy({
      top: direction === 'up' ? -resolvedScrollStepPx : resolvedScrollStepPx,
      behavior: 'smooth',
    });
  };

  const contentStyle = useMemo(() => ({ gap: itemGapPx }), [itemGapPx]);

  if (!isScrollable) {
    return (
      <div className={cn('flex w-full min-w-0 flex-col', className)} style={contentStyle}>
        {children}
      </div>
    );
  }

  return (
    <div className={cn('relative w-full min-w-0', className)}>
      <ScrollableListEdgeShadow direction="up" visible={canScrollUp} />
      <ScrollableListEdgeShadow direction="down" visible={canScrollDown} />
      <ScrollableListArrow
        direction="up"
        visible={canScrollUp}
        onClick={() => scrollByDirection('up')}
      />
      <ScrollableListArrow
        direction="down"
        visible={canScrollDown}
        onClick={() => scrollByDirection('down')}
      />

      <div
        ref={scrollRef}
        className="no-scrollbar flex w-full min-w-0 flex-col overflow-x-hidden overflow-y-auto px-1 rounded-2xl"
        style={{ maxHeight: scrollListMaxHeight }}
      >
        <div ref={contentRef} className="flex w-full min-w-0 flex-col" style={contentStyle}>
          {children}
        </div>
      </div>
    </div>
  );
}

/** One line of items (chips, tags) that scrolls sideways, with an arrow at each edge that has more. */
export function ScrollableRow({
  children,
  className,
  contentClassName,
}: {
  children: React.ReactNode;
  className?: string;
  /** classes for the line itself, such as its gap */
  contentClassName?: string;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const { canBack, canForward } = useScrollEdges({
    scrollRef,
    contentRef,
    axis: Axis.Horizontal,
    enabled: true,
    thresholdPx: SCROLLABLE_LIST_DEFAULTS.scrollEdgeThresholdPx,
  });

  const scrollBySide = (side: 'left' | 'right') => {
    const element = scrollRef.current;
    if (!element) return;
    const step = element.clientWidth * ROW_STEP_SHARE;
    element.scrollBy({ left: side === 'left' ? -step : step, behavior: 'smooth' });
  };

  return (
    <div className={cn('relative w-full min-w-0 shrink-0', className)}>
      <ScrollableListEdgeShadow direction="left" visible={canBack} />
      <ScrollableListEdgeShadow direction="right" visible={canForward} />
      <ScrollableListArrow
        direction="left"
        visible={canBack}
        onClick={() => scrollBySide('left')}
      />
      <ScrollableListArrow
        direction="right"
        visible={canForward}
        onClick={() => scrollBySide('right')}
      />
      <div ref={scrollRef} className="no-scrollbar w-full min-w-0 overflow-x-auto">
        <div ref={contentRef} className={cn('flex w-max', contentClassName)}>
          {children}
        </div>
      </div>
    </div>
  );
}
