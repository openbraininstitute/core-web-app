'use client';

import {
  RiArrowLeftLine,
  RiArrowRightLine,
  RiBookOpenLine,
  RiFootprintFill,
  RiSubtractLine,
  RiUnpinLine,
} from '@remixicon/react';
import { useAtomValue, useSetAtom } from 'jotai';
import {
  AnimatePresence,
  domMax,
  LazyMotion,
  m,
  useDragControls,
  useMotionValue,
} from 'motion/react';
import Link from 'next/link';
import { Fragment, type PointerEvent, type ReactNode, useRef, useState } from 'react';

import { config } from '@/config';
import { learnPagePath } from '@/features/learn/courses/catalogue';
import {
  PlayButton,
  WalkthroughCallout,
  WalkthroughStage,
} from '@/features/learn/walkthroughs/components/walkthrough-stage';
import { ResizeSide } from '@/features/learn/walkthroughs/constants';
import { WALKTHROUGHS } from '@/features/learn/walkthroughs/content';
import { stepTitle, walkthroughFrames } from '@/features/learn/walkthroughs/helpers';
import { useAutoplay } from '@/features/learn/walkthroughs/hooks/use-autoplay';
import { pinnedWalkthroughAtom } from '@/features/learn/walkthroughs/pinned';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { Button } from '@/ui/molecules/button';
import { usePanelState } from '@/ui/segments/ai/hooks';
import { cn } from '@/utils/css-class';

import type {
  IPinnedWalkthrough,
  TResizeSide,
  TWalkthrough,
} from '@/features/learn/walkthroughs/types';

const WIDTH = { start: 540, least: 320 };

const HEADER_BUTTON =
  'size-[30px] rounded-full p-0 text-white/80 hover:bg-white/15 hover:text-white! has-[>svg]:p-0';

function HeaderButton({
  label,
  testId,
  onClick,
  children,
}: {
  label: string;
  testId: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Button
      variant="ghost"
      aria-label={label}
      title={label}
      data-testid={testId}
      onClick={onClick}
      onPointerDown={(e) => e.stopPropagation()}
      className={HEADER_BUTTON}
    >
      {children}
    </Button>
  );
}

function PinnedPanel({
  pinned,
  walkthrough,
}: {
  pinned: IPinnedWalkthrough;
  walkthrough: TWalkthrough;
}) {
  const setPinned = useSetAtom(pinnedWalkthroughAtom);
  const { virtualLabId, projectId } = useWorkspace();
  const { isFullscreen } = usePanelState();
  const bounds = useRef<HTMLDivElement>(null);
  const drag = useDragControls();
  const x = useMotionValue(0);
  const y = useMotionValue(0);

  const box = useRef<HTMLElement>(null);
  const [dragged, setDragged] = useState<number | null>(null);

  const frames = walkthroughFrames(walkthrough);
  const end = frames.length - 1;
  const at = Math.min(Math.max(Math.trunc(pinned.at) || 0, 0), end);
  const playing = pinned.playing === true;
  const goTo = (next: number) =>
    setPinned((current) => current && { ...current, at: Math.min(Math.max(next, 0), end) });
  const { time, toggle: play } = useAutoplay({
    at,
    frames,
    playing,
    visible: pinned.open && !isFullscreen,
    goTo,
    setPlaying: (on) => setPinned((current) => current && { ...current, playing: on }),
  });

  const now = frames[at];
  const last = at === end;
  const { spec } = walkthrough;
  const step = `Step ${now.step + 1} of ${spec.steps.length}`;
  const width = dragged ?? pinned.width ?? WIDTH.start;

  const resize = (side: TResizeSide) => (e: PointerEvent<HTMLDivElement>) => {
    const el = box.current;
    if (!el || e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const handle = e.currentTarget;
    handle.setPointerCapture(e.pointerId);
    const from = el.getBoundingClientRect();
    const area = bounds.current?.getBoundingClientRect();
    if (!area) return;
    const fromX = x.get();
    const ratio = walkthrough.shot.w / walkthrough.shot.h;
    const room = side === ResizeSide.Left ? from.right - area.left : area.right - from.left;
    const tall = (from.top - area.top) * ratio + from.width;
    const most = Math.max(WIDTH.least, Math.min(room, tall));
    let now = from.width;
    const onMove = (move: globalThis.PointerEvent) => {
      const by = move.clientX - e.clientX;
      const wanted = from.width + (side === ResizeSide.Left ? -by : by);
      now = Math.min(Math.max(wanted, WIDTH.least), most);
      setDragged(now);
      if (side === ResizeSide.Right) x.set(fromX + now - from.width);
    };
    const onEnd = () => {
      handle.removeEventListener('pointermove', onMove);
      handle.removeEventListener('pointerup', onEnd);
      handle.removeEventListener('pointercancel', onEnd);
      setPinned((current) => current && { ...current, width: now });
      setDragged(null);
    };
    handle.addEventListener('pointermove', onMove);
    handle.addEventListener('pointerup', onEnd);
    handle.addEventListener('pointercancel', onEnd);
  };
  const learn = `${learnPagePath(config.ROOT_ROUTE, virtualLabId, projectId)}?section=walkthroughs&walkthrough=${walkthrough.id}`;

  return (
    <div
      className={cn(
        'pointer-events-none relative z-[1100] [grid-area:main]',
        isFullscreen && 'hidden'
      )}
    >
      <div ref={bounds} aria-hidden className="absolute inset-[8px]" />
      <LazyMotion features={domMax}>
        <AnimatePresence initial={false} mode="popLayout">
          {pinned.open ? (
            <m.section
              key="window"
              ref={box}
              data-testid="pinned-walkthrough"
              aria-label={`Walkthrough: ${spec.title}`}
              drag
              dragListener={false}
              dragControls={drag}
              dragConstraints={bounds}
              dragMomentum={false}
              dragElastic={0}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              style={{ x, y, width, transformOrigin: 'right bottom' }}
              className="pointer-events-auto absolute right-[12px] bottom-[12px] flex max-w-[calc(100%-16px)] flex-col overflow-hidden rounded-[18px] bg-white shadow-[0_24px_60px_-12px_color-mix(in_srgb,var(--color-primary-9)_40%,transparent),0_0_0_1px_color-mix(in_srgb,var(--color-primary-9)_10%,transparent)] max-md:right-[8px]"
            >
              <header
                onPointerDown={(e) => drag.start(e)}
                className="flex cursor-grab touch-none items-center gap-[2px] bg-primary-9 py-[8px] pr-[8px] pl-[16px] select-none active:cursor-grabbing"
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-[14px] leading-[18px] font-bold text-white">
                    {spec.title}
                  </span>
                  <span className="text-[11px] leading-[15px] text-white/70">{step}</span>
                </span>
                <Button variant="ghost" asChild className={HEADER_BUTTON}>
                  <Link
                    href={learn}
                    aria-label="Open in Learn"
                    title="Open in Learn"
                    onPointerDown={(e) => e.stopPropagation()}
                  >
                    <RiBookOpenLine className="size-[17px]" />
                  </Link>
                </Button>
                <HeaderButton
                  label="Unpin"
                  testId="pinned-walkthrough-unpin"
                  onClick={() => setPinned(null)}
                >
                  <RiUnpinLine className="size-[17px]" />
                </HeaderButton>
                <HeaderButton
                  label="Collapse"
                  testId="pinned-walkthrough-collapse"
                  onClick={() => setPinned({ ...pinned, open: false })}
                >
                  <RiSubtractLine className="size-[20px]" />
                </HeaderButton>
              </header>
              <div className="flex flex-col gap-[10px] p-[12px]">
                <WalkthroughStage
                  walkthrough={walkthrough}
                  at={at}
                  onNext={() => goTo(at + 1)}
                  playing={time}
                  small
                  className="w-full rounded-[10px]"
                />
                <div
                  data-testid="pinned-walkthrough-text"
                  className="secondary-scrollbar flex max-h-[180px] min-h-[58px] flex-col gap-[2px] overflow-y-auto px-[4px]"
                >
                  <span className="text-neutral-4 text-[12px] leading-[16px] font-semibold">
                    {stepTitle(spec, now.step)}
                  </span>
                  <WalkthroughCallout
                    frame={now.title || now.description ? now : { title: now.label }}
                  />
                </div>
                <div className="flex items-center gap-[8px]">
                  <Button
                    variant="outline"
                    data-testid="pinned-walkthrough-back"
                    disabled={at === 0}
                    onClick={() => goTo(at - 1)}
                    className="text-primary-8 hover:bg-primary-0 hover:text-primary-8 active:bg-primary-0 h-[34px] gap-[6px] rounded-full px-[14px] text-[13px] font-semibold shadow-none disabled:opacity-40 has-[>svg]:px-[14px]"
                  >
                    <RiArrowLeftLine className="size-[15px]" />
                    Back
                  </Button>
                  <PlayButton
                    playing={playing}
                    onClick={play}
                    testId="pinned-walkthrough-play"
                    className="size-[34px] text-[14.5px]"
                  />
                  <span className="flex-1 text-center text-[12px] text-neutral-4 tabular-nums">
                    {at + 1} / {frames.length}
                  </span>
                  <Button
                    data-testid="pinned-walkthrough-next"
                    onClick={() => (last ? setPinned(null) : goTo(at + 1))}
                    className="hover:bg-primary-8 h-[34px] gap-[6px] rounded-full px-[16px] text-[13px] font-semibold shadow-none has-[>svg]:px-[16px]"
                  >
                    {last ? 'Done' : 'Next'}
                    {!last && <RiArrowRightLine className="size-[15px]" />}
                  </Button>
                </div>
              </div>
              {Object.values(ResizeSide).map((side) => (
                <Fragment key={side}>
                  <div
                    aria-hidden
                    data-testid={`pinned-walkthrough-resize-${side}`}
                    onPointerDown={resize(side)}
                    className={cn(
                      'absolute top-[56px] bottom-[18px] w-[8px] cursor-ew-resize touch-none',
                      side === ResizeSide.Left ? 'left-0' : 'right-0'
                    )}
                  />
                  <div
                    aria-hidden
                    data-testid={`pinned-walkthrough-corner-${side}`}
                    onPointerDown={resize(side)}
                    className={cn(
                      'group/corner absolute bottom-0 size-[22px] touch-none',
                      side === ResizeSide.Left
                        ? 'left-0 cursor-nesw-resize'
                        : 'right-0 cursor-nwse-resize'
                    )}
                  >
                    <span
                      className={cn(
                        'absolute bottom-[5px] size-[9px] border-b-2 border-neutral-3 transition-colors group-hover/corner:border-primary-9',
                        side === ResizeSide.Left
                          ? 'left-[5px] rounded-bl-[6px] border-l-2'
                          : 'right-[5px] rounded-br-[6px] border-r-2'
                      )}
                    />
                  </div>
                </Fragment>
              ))}
            </m.section>
          ) : (
            <m.button
              key="circle"
              type="button"
              data-testid="pinned-walkthrough-circle"
              aria-label={`Open the walkthrough ${spec.title}, ${step.toLowerCase()}`}
              title={`${spec.title} · ${step}`}
              onClick={() => setPinned({ ...pinned, open: true })}
              initial={{ opacity: 0, scale: 0.5 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.5 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              className="pointer-events-auto absolute right-[12px] bottom-[12px] flex size-[48px] items-center justify-center rounded-full bg-primary-9 text-white shadow-[0_8px_20px_-4px_color-mix(in_srgb,var(--color-primary-9)_50%,transparent)] transition-colors hover:bg-primary-8"
            >
              <RiFootprintFill className="size-[22px]" />
              <span className="absolute -top-[4px] -right-[4px] flex h-[20px] min-w-[20px] items-center justify-center rounded-full bg-secondary-2 px-[5px] text-[11px] font-bold text-white tabular-nums">
                {now.step + 1}
              </span>
            </m.button>
          )}
        </AnimatePresence>
      </LazyMotion>
    </div>
  );
}

export function PinnedWalkthrough() {
  const pinned = useAtomValue(pinnedWalkthroughAtom);
  const walkthrough = WALKTHROUGHS.find((w) => w.id === pinned?.id);
  if (!pinned || !walkthrough) return null;
  return <PinnedPanel pinned={pinned} walkthrough={walkthrough} />;
}
