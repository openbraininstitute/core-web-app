'use client';

import { RiArrowLeftSLine, RiArrowRightSLine } from '@remixicon/react';
import { useRef, useState } from 'react';

import { GridActionType } from '@/features/data-grid/core';
import { MiniDetailViewRenderer } from '@/ui/segments/mini-detail-view';
import { cn } from '@/utils/css-class';

import type { KeyboardEvent, PointerEvent, WheelEvent } from 'react';
import type { EntityCoreObjectTypes } from '@/api/entitycore/types';
import type { IGridRendererProps, TGridRenderer } from '@/features/data-grid/react/renderer';
import type { ICardsRendererOptions } from '@/features/data-grid/renderers/cards/types';

const NO_ROWS_TEXT = 'No entities to show';
const CARD_WIDTH = '64%';
const STACK_DEPTH = 4;
const STACK_OFFSET = 30;
const STACK_STEP = 3;
const SWIPE_DISTANCE = 240;
const DRAG_THRESHOLD = 6;
const WHEEL_THRESHOLD = 40;
const WHEEL_PAUSE_MS = 350;

function stackTransform(offset: number) {
  const side = Math.sign(offset);
  const reach = Math.abs(offset);
  const near = Math.min(reach, 1);
  const far = Math.min(Math.max(reach - 1, 0), STACK_DEPTH - 1);
  const x = side * (STACK_OFFSET * near + STACK_STEP * far);
  const scale = 1 - 0.13 * near - 0.03 * far;
  return `translateX(${x - 50}%) scale(${scale})`;
}

function stackStyle(offset: number) {
  return {
    width: CARD_WIDTH,
    transform: stackTransform(offset),
    zIndex: Math.round(100 - Math.abs(offset) * 10),
  };
}

function CardDeck({
  records,
  firstIndex,
  total,
  startAtEnd,
  onPageEdge,
  section,
  dataType,
  isPrivate,
  virtualLabData,
}: ICardsRendererOptions & {
  records: EntityCoreObjectTypes[];
  firstIndex: number;
  total: number;
  startAtEnd: boolean;
  onPageEdge: (direction: 1 | -1) => void;
}) {
  const [active, setActive] = useState(startAtEnd ? records.length - 1 : 0);
  const current = Math.min(active, records.length - 1);
  const position = firstIndex + current;
  const go = (index: number) => {
    if (index > records.length - 1 && firstIndex + records.length < total) onPageEdge(1);
    else if (index < 0 && firstIndex > 0) onPageEdge(-1);
    else setActive(Math.max(0, Math.min(records.length - 1, index)));
  };

  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef<number | null>(null);
  const dragged = useRef(false);
  const dragDistance = useRef(0);
  const wheel = useRef({ total: 0, last: 0, lockedUntil: 0 });

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragStart.current = e.clientX;
    dragged.current = false;
    dragDistance.current = 0;
  };
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    if (dragStart.current === null) return;
    const dx = e.clientX - dragStart.current;
    if (!dragged.current && Math.abs(dx) < DRAG_THRESHOLD) return;
    if (!dragged.current) {
      dragged.current = true;
      setDragging(true);
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    dragDistance.current = dx;
    setDragX(dx);
  };
  const endDrag = () => {
    if (dragStart.current === null) return;
    dragStart.current = null;
    const dx = dragDistance.current;
    if (dragged.current) {
      const steps = Math.round(-dx / SWIPE_DISTANCE) || (Math.abs(dx) > 50 ? -Math.sign(dx) : 0);
      go(current + steps);
    }
    setDragX(0);
    setDragging(false);
  };
  const onClickCapture = (e: { stopPropagation: () => void; preventDefault: () => void }) => {
    if (!dragged.current) return;
    dragged.current = false;
    e.stopPropagation();
    e.preventDefault();
  };
  const onWheel = (e: WheelEvent<HTMLElement>) => {
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0;
    if (!delta) return;
    const now = e.timeStamp;
    const w = wheel.current;
    if (now - w.last > 200) w.total = 0;
    w.last = now;
    if (now < w.lockedUntil) return;
    w.total += delta;
    if (Math.abs(w.total) < WHEEL_THRESHOLD) return;
    go(current + Math.sign(w.total));
    w.total = 0;
    w.lockedUntil = now + WHEEL_PAUSE_MS;
  };
  const deckPosition = current - dragX / SWIPE_DISTANCE;

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'ArrowLeft') go(current - 1);
    if (e.key === 'ArrowRight') go(current + 1);
  };

  return (
    <section
      data-testid="data-grid-cards"
      aria-roledescription="carousel"
      aria-label="Cards"
      // biome-ignore lint/a11y/noNoninteractiveTabindex: focusable so the arrow keys work
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onClickCapture={onClickCapture}
      onWheel={onWheel}
      onDragStart={(e) => e.preventDefault()}
      className={cn(
        'relative h-full touch-pan-y overflow-hidden overscroll-x-contain outline-none select-none',
        dragging && 'cursor-grabbing'
      )}
    >
      {records.map((record, index) => {
        const offset = index - deckPosition;
        if (Math.abs(offset) > STACK_DEPTH + 0.5) return null;
        const front = index === current && !dragging;
        return (
          <div
            key={record.id}
            data-testid="data-grid-card"
            aria-hidden={!front}
            inert={!front}
            className={cn(
              'absolute inset-y-2 left-1/2 overflow-hidden rounded-2xl shadow-[0_10px_30px_color-mix(in_srgb,var(--color-primary-9)_18%,transparent)]',
              !dragging && 'transition-transform duration-500 ease-out'
            )}
            style={stackStyle(offset)}
          >
            <MiniDetailViewRenderer
              section={section}
              record={record}
              dataType={dataType}
              enableAnimation={false}
              isPrivate={isPrivate ? isPrivate(record) : true}
              virtualLabData={virtualLabData}
            />
          </div>
        );
      })}
      {records.map((record, index) => {
        const offset = index - current;
        if (dragging || offset === 0 || Math.abs(offset) > STACK_DEPTH) return null;
        return (
          <button
            key={record.id}
            type="button"
            aria-label={`Show ${record.name}`}
            onClick={() => go(index)}
            className="absolute inset-y-2 left-1/2 cursor-pointer rounded-2xl"
            style={stackStyle(offset)}
          />
        );
      })}
      {[
        { side: -1, label: 'Previous', Icon: RiArrowLeftSLine, disabled: position === 0 },
        {
          side: 1,
          label: 'Next',
          Icon: RiArrowRightSLine,
          disabled: position >= total - 1,
        },
      ].map(({ side, label, Icon, disabled }) => (
        <button
          key={label}
          type="button"
          aria-label={label}
          disabled={disabled}
          onClick={() => go(current + side)}
          className={cn(
            'text-primary-8 absolute top-1/2 z-[200] flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-white shadow-sm transition-transform hover:scale-105 disabled:opacity-0',
            side < 0 ? 'left-3' : 'right-3'
          )}
        >
          <Icon size={22} />
        </button>
      ))}
      <div
        data-testid="data-grid-cards-position"
        className="text-primary-8 absolute right-4 bottom-4 z-[200] rounded-full bg-white px-3 py-1 text-xs font-medium shadow-sm"
      >
        {(position + 1).toLocaleString()} of {total.toLocaleString()}
      </div>
    </section>
  );
}

function CardsGallery<Row>({
  rows,
  loading,
  noRowsOverlay,
  controller,
  state,
  total,
  ...options
}: IGridRendererProps<Row> & ICardsRendererOptions) {
  const records = rows as unknown as EntityCoreObjectTypes[];
  const [startAtEnd, setStartAtEnd] = useState(false);
  const onPageEdge = (direction: 1 | -1) => {
    setStartAtEnd(direction < 0);
    controller.store.dispatch({ type: GridActionType.SetPage, page: state.page + direction });
  };

  if (records.length === 0) {
    return (
      <div
        data-testid="data-grid-cards-empty"
        aria-busy={loading}
        className="text-neutral-4 flex h-full items-center justify-center"
      >
        {loading ? (
          <div
            className="bg-neutral-1 h-[calc(100%-1rem)] animate-pulse rounded-2xl"
            style={{ width: CARD_WIDTH }}
          />
        ) : (
          (noRowsOverlay ?? NO_ROWS_TEXT)
        )}
      </div>
    );
  }

  return (
    <CardDeck
      key={records[0]?.id}
      records={records}
      firstIndex={(state.page - 1) * state.pageSize}
      total={Math.max(total, records.length)}
      startAtEnd={startAtEnd}
      onPageEdge={onPageEdge}
      section={options.section}
      dataType={options.dataType}
      isPrivate={options.isPrivate}
      virtualLabData={options.virtualLabData}
    />
  );
}

/** A renderer that shows the rows as a deck of mini detail views, one at a time. */
export function createCardsRenderer(options: ICardsRendererOptions): TGridRenderer {
  return function CardsRenderer<Row>(props: IGridRendererProps<Row>) {
    return <CardsGallery {...props} {...options} />;
  };
}
