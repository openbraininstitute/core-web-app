'use client';

import { RiCursorFill, RiPauseFill, RiPlayFill } from '@remixicon/react';
import { useEffect, useRef } from 'react';
import { match } from 'ts-pattern';

import { CalloutSide, WalkthroughAction } from '@/features/learn/walkthroughs/constants';
import {
  calloutSide,
  cameraOf,
  glassMask,
  padBox,
  pct,
  seenBox,
  stepTitle,
  walkthroughFrames,
} from '@/features/learn/walkthroughs/helpers';
import { Button } from '@/ui/molecules/button';
import { MarkdownDescription } from '@/ui/molecules/markdown-description';
import { cn } from '@/utils/css-class';

import type { CSSProperties } from 'react';
import type {
  TWalkthrough,
  TWalkthroughBox,
  TWalkthroughFrame,
} from '@/features/learn/walkthroughs/types';

const CALLOUT_WIDTH = 0.34;
const CLICKED = new Set<string>([
  WalkthroughAction.Click,
  WalkthroughAction.Type,
  WalkthroughAction.Choose,
]);
const SPOT_PAD = 6;
const GLIDE = 'duration-700 ease-[cubic-bezier(0.22,0.61,0.36,1)] motion-reduce:transition-none';

export function WalkthroughCallout({
  frame,
  className,
}: {
  frame: Pick<TWalkthroughFrame, 'title' | 'description'>;
  className?: string;
}) {
  if (!frame.title && !frame.description) return null;
  return (
    <div className={cn('flex flex-col gap-[4px]', className)}>
      {frame.title && (
        <p className="text-primary-9 text-[16px] leading-[22px] font-bold">{frame.title}</p>
      )}
      <MarkdownDescription className="text-neutral-4 text-[14px] leading-[21px]">
        {frame.description}
      </MarkdownDescription>
    </div>
  );
}

function calloutPlace(box: TWalkthroughBox, shot: TWalkthrough['shot']): CSSProperties {
  const seen = seenBox(box, shot);
  const share = (value: number) => `${value * 100}%`;
  const gap = (value: number) => `calc(${share(value)} + 10px)`;
  const room = (value: number) => `calc(${share(value)} - 10px)`;
  const centred = Math.min(
    Math.max(seen.x + seen.w / 2 - CALLOUT_WIDTH / 2, 0.02),
    0.98 - CALLOUT_WIDTH
  );
  const top = Math.max(seen.y, 0.03);
  const foot = Math.min(seen.y + seen.h, 0.97);
  const level =
    seen.y + seen.h / 2 > 0.5
      ? { bottom: share(1 - foot), maxHeight: share(foot - 0.03) }
      : { top: share(top), maxHeight: share(0.97 - top) };
  const place = match(calloutSide(seen, CALLOUT_WIDTH))
    .with(CalloutSide.Right, () => ({ left: gap(seen.x + seen.w), ...level }))
    .with(CalloutSide.Left, () => ({ right: gap(1 - seen.x), ...level }))
    .with(CalloutSide.Below, () => ({
      left: share(centred),
      top: gap(seen.y + seen.h),
      maxHeight: room(0.97 - seen.y - seen.h),
    }))
    .with(CalloutSide.Above, () => ({
      left: share(centred),
      bottom: gap(1 - seen.y),
      maxHeight: room(seen.y - 0.03),
    }))
    .exhaustive();
  return { width: share(CALLOUT_WIDTH), ...place };
}

function ClickRipple({ style }: { style: CSSProperties }) {
  const ring = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ring.current;
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const pulse = el.animate(
      [
        { transform: 'translate(-50%, -50%) scale(0.5)', opacity: 0 },
        { transform: 'translate(-50%, -50%) scale(0.7)', opacity: 0.9, offset: 0.15 },
        { transform: 'translate(-50%, -50%) scale(1.8)', opacity: 0 },
      ],
      { duration: 650, delay: 750, iterations: 2, easing: 'ease-out', fill: 'both' }
    );
    return () => pulse.cancel();
  }, []);
  return (
    <span
      ref={ring}
      aria-hidden
      className="pointer-events-none absolute size-[3.2cqw] rounded-full border-2 border-white bg-white/30 opacity-0"
      style={style}
    />
  );
}

function FrameFill({ time, left, width }: { time: number | null; left: string; width: string }) {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!bar.current || time === null) return;
    const fill = bar.current.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], {
      duration: time,
      easing: 'linear',
      fill: 'forwards',
    });
    return () => fill.cancel();
  }, [time]);
  return (
    <div
      ref={bar}
      className="bg-primary-8/60 absolute inset-y-0 origin-left scale-x-0"
      style={{ left, width }}
    />
  );
}

function FrameProgress({ at, count, time }: { at: number; count: number; time: number | null }) {
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-white/40">
      <div
        className="bg-primary-8 absolute inset-y-0 left-0 transition-[width] duration-300"
        style={{ width: pct(at, count) }}
      />
      <FrameFill key={at} time={time} left={pct(at, count)} width={pct(1, count)} />
    </div>
  );
}

export function WalkthroughStage({
  walkthrough,
  at,
  onNext,
  playing = null,
  small = false,
  className,
  style,
}: {
  walkthrough: TWalkthrough;
  at: number;
  onNext: () => void;
  /** How long this frame stays while playing, ms; null when paused. */
  playing?: number | null;
  small?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const frames = walkthroughFrames(walkthrough);
  const now = frames[at];
  const { shot, images } = walkthrough;
  const box = padBox(now.box, shot, SPOT_PAD);
  const camera = cameraOf(box, shot);
  const clicked = CLICKED.has(now.action);
  const corner = now.radius + SPOT_PAD;
  const radius = `calc(${corner} * 100cqw / ${shot.w})`;
  const middle = { left: pct(box.x + box.w / 2, shot.w), top: pct(box.y + box.h / 2, shot.h) };
  const words = now.title || now.description ? now : { title: now.label };

  return (
    <div
      data-testid="learn-walkthrough-stage"
      className={cn(
        'border-neutral-2 bg-neutral-1 relative overflow-hidden rounded-[14px] border [container-type:inline-size]',
        className
      )}
      style={{ aspectRatio: `${shot.w} / ${shot.h}`, ...style }}
    >
      <div
        className={cn('absolute inset-0 transition-transform', GLIDE)}
        style={{
          transform: `scale(${camera.zoom})`,
          transformOrigin: `${camera.x * 100}% ${camera.y * 100}%`,
        }}
      >
        {images.map((src, i) => (
          // biome-ignore lint/performance/noImgElement: static screenshots, all there to fade between
          <img
            key={src}
            src={src}
            alt={i === now.image ? `${stepTitle(walkthrough.spec, now.step)}: ${now.label}` : ''}
            draggable={false}
            loading={i === now.image ? 'eager' : 'lazy'}
            className={cn(
              'absolute inset-0 size-full transition-opacity duration-500',
              i === now.image ? 'opacity-100' : 'opacity-0'
            )}
          />
        ))}
        <div
          aria-hidden
          data-testid="learn-walkthrough-glass"
          className={cn(
            'pointer-events-none absolute inset-0 bg-primary-8/24 backdrop-blur-[0.5px] backdrop-grayscale-[0.6] transition-[mask-position,mask-size]',
            GLIDE
          )}
          style={glassMask(box, shot, corner)}
        />
        <Button
          variant="bare"
          data-testid="learn-walkthrough-spot"
          data-action={now.action}
          aria-label={now.label}
          onClick={onNext}
          className={cn(
            'absolute h-auto rounded-none bg-transparent p-0 shadow-[0_0_0_1.5px_color-mix(in_srgb,var(--color-white)_95%,transparent),0_0_0_6px_color-mix(in_srgb,var(--color-white)_28%,transparent),0_10px_28px_-6px_color-mix(in_srgb,var(--color-primary-9)_50%,transparent)] transition-[left,top,width,height,border-radius]',
            GLIDE,
            at === frames.length - 1 ? 'cursor-default' : 'cursor-pointer'
          )}
          style={{
            left: pct(box.x, shot.w),
            top: pct(box.y, shot.h),
            width: pct(box.w, shot.w),
            height: pct(box.h, shot.h),
            borderRadius: radius,
          }}
        />
        {clicked && (
          <>
            <ClickRipple key={at} style={middle} />
            <RiCursorFill
              aria-hidden
              className={cn(
                'text-primary-9 pointer-events-none absolute size-[2cqw] min-h-[14px] min-w-[14px] -translate-x-[23%] -translate-y-[12%] drop-shadow-[0_1px_2px_color-mix(in_srgb,var(--color-white)_90%,transparent)] transition-[left,top] delay-100',
                GLIDE
              )}
              style={middle}
            />
          </>
        )}
      </div>
      {!small && (
        <div
          key={at}
          data-testid="learn-walkthrough-callout"
          className="animate-fade-in absolute min-w-[240px] overflow-y-auto rounded-[14px] bg-white px-[20px] py-[16px] [scrollbar-width:none] shadow-[0_18px_40px_-12px_color-mix(in_srgb,var(--color-primary-9)_45%,transparent)] [animation-delay:350ms] [animation-duration:400ms] motion-reduce:animate-none"
          style={calloutPlace(box, shot)}
        >
          <p className="text-neutral-4 mb-[4px] text-[11px] leading-[14px] font-semibold">
            {at + 1} of {frames.length}
          </p>
          <WalkthroughCallout frame={words} />
        </div>
      )}
      <FrameProgress at={at} count={frames.length} time={playing} />
    </div>
  );
}

export function PlayButton({
  playing,
  onClick,
  testId,
  className,
}: {
  playing: boolean;
  onClick: () => void;
  testId: string;
  className?: string;
}) {
  const Icon = playing ? RiPauseFill : RiPlayFill;
  return (
    <Button
      variant="outline"
      data-testid={testId}
      aria-label={playing ? 'Pause' : 'Play'}
      aria-pressed={playing}
      title={playing ? 'Pause' : 'Play it through'}
      onClick={onClick}
      className={cn(
        'text-primary-8 hover:bg-primary-0 hover:text-primary-8 active:bg-primary-0 rounded-full p-0 shadow-none has-[>svg]:p-0',
        className
      )}
    >
      <Icon className="size-[1.1em]" />
    </Button>
  );
}
