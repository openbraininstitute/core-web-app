'use client';

import {
  RiArrowLeftLine,
  RiArrowLeftSLine,
  RiArrowRightLine,
  RiArrowRightSLine,
  RiDownloadLine,
  RiPauseFill,
  RiPlayFill,
  RiPushpinLine,
  RiUnpinLine,
} from '@remixicon/react';
import { WheelGesturesPlugin } from 'embla-carousel-wheel-gestures';
import { useAtom } from 'jotai';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useState } from 'react';

import { config } from '@/config';
import { listBox } from '@/features/learn/helpers';
import { WalkthroughStage } from '@/features/learn/walkthroughs/components/walkthrough-stage';
import { WalkthroughView } from '@/features/learn/walkthroughs/constants';
import { WALKTHROUGHS } from '@/features/learn/walkthroughs/content';
import {
  frameTime,
  pageHref,
  plainFirstLine,
  stepTitle,
  walkthroughFrames,
} from '@/features/learn/walkthroughs/helpers';
import { pinnedWalkthroughAtom } from '@/features/learn/walkthroughs/pinned';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { Button } from '@/ui/molecules/button';
import {
  Carousel,
  type CarouselApi,
  CarouselContent,
  CarouselItem,
  useCarousel,
} from '@/ui/molecules/carousel';
import { Skeleton } from '@/ui/molecules/skeleton';
import { cn } from '@/utils/css-class';

import type { TWalkthrough, TWalkthroughView } from '@/features/learn/walkthroughs/types';

const WalkthroughPdfView = dynamic(
  () => import('@/features/learn/walkthroughs/components/walkthrough-pdf-view'),
  { ssr: false, loading: () => <Skeleton className="aspect-[842/595] w-full rounded-[14px]" /> }
);

const VIEW_LABEL: Record<TWalkthroughView, string> = {
  [WalkthroughView.Steps]: 'Steps',
  [WalkthroughView.Pdf]: 'PDF',
};

const STAGE = 'flex items-center justify-center lg:min-h-0 lg:flex-1 lg:[container-type:size]';
const fitted = (w: number, h: number) => ({
  aspectRatio: `${w} / ${h}`,
  width: `min(100%, calc(100cqh * ${w} / ${h}))`,
});

const STRIP_OPTIONS = {
  align: 'start',
  containScroll: 'trimSnaps',
  inViewThreshold: 0.95,
} as const;
const STRIP_PLUGINS = [WheelGesturesPlugin()];
const STRIP_ARROW =
  'absolute top-1/2 z-10 size-[30px] -translate-y-1/2 rounded-full border border-neutral-2 bg-white text-primary-9 opacity-0 shadow-sm transition-opacity hover:bg-primary-0 enabled:group-hover/strip:opacity-100 enabled:focus-visible:opacity-100 disabled:pointer-events-none disabled:opacity-0';
const WHEEL_NOTCH_MS = 220;

function StripEnds() {
  const { canScrollPrev, canScrollNext, scrollPrev, scrollNext } = useCarousel();
  const fade =
    'pointer-events-none absolute inset-y-0 z-10 w-[48px] transition-opacity duration-300';
  return (
    <>
      <div
        aria-hidden
        className={cn(
          fade,
          'from-neutral-1 left-0 bg-linear-to-r to-transparent',
          !canScrollPrev && 'opacity-0'
        )}
      />
      <div
        aria-hidden
        className={cn(
          fade,
          'from-neutral-1 right-0 bg-linear-to-l to-transparent',
          !canScrollNext && 'opacity-0'
        )}
      />
      <Button
        variant="icon"
        aria-label="Earlier steps"
        disabled={!canScrollPrev}
        onClick={scrollPrev}
        className={cn(STRIP_ARROW, 'left-[4px]')}
      >
        <RiArrowLeftSLine className="size-[18px]" />
      </Button>
      <Button
        variant="icon"
        aria-label="Later steps"
        disabled={!canScrollNext}
        onClick={scrollNext}
        className={cn(STRIP_ARROW, 'right-[4px]')}
      >
        <RiArrowRightSLine className="size-[18px]" />
      </Button>
    </>
  );
}

const BUTTON =
  'flex h-[38px] items-center gap-[6px] rounded-full px-[16px] text-[13px] font-semibold transition-colors';
const BUTTON_GHOST = cn(
  BUTTON,
  'border border-neutral-2 text-primary-8 hover:bg-primary-0 disabled:opacity-40'
);
const BUTTON_DARK = cn(BUTTON, 'bg-primary-9 text-white hover:bg-primary-8');
const BUTTON_GO = cn(BUTTON, 'bg-secondary-2 text-white! hover:bg-green-main');

export function WalkthroughsIndex({
  selected,
  onSelect,
}: {
  selected: TWalkthrough | undefined;
  onSelect: (id: string) => void;
}) {
  const lb = listBox();
  return (
    <div className={lb.box}>
      {WALKTHROUGHS.length === 0 && (
        <p className="text-neutral-4 p-[12px] text-[13px]">No walkthroughs yet.</p>
      )}
      <ul className="secondary-scrollbar -mr-[6px] flex min-h-0 flex-col gap-[9px] overflow-y-auto pr-[6px]">
        {WALKTHROUGHS.map((w) => {
          const on = w.id === selected?.id;
          return (
            <li key={w.id}>
              <button
                type="button"
                aria-pressed={on}
                data-learn="row"
                data-testid={`learn-walkthrough-${w.id}`}
                onClick={() => onSelect(w.id)}
                className={cn(
                  'flex w-full items-center gap-[14px] rounded-[12px] p-[12px] text-left transition-shadow',
                  on
                    ? 'bg-primary-1 shadow-[inset_0_0_0_1.5px_var(--color-primary-8)]'
                    : 'shadow-[inset_0_0_0_1px_var(--color-neutral-1)] hover:shadow-[inset_0_0_0_1px_var(--color-neutral-2)] bg-white'
                )}
              >
                {/* biome-ignore lint/performance/noImgElement: a small static thumbnail */}
                <img
                  src={w.images[0]}
                  alt=""
                  className="h-[58px] w-[92px] shrink-0 rounded-[8px] object-cover object-left-top shadow-[inset_0_0_0_1px_var(--color-neutral-1)]"
                />
                <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
                  <span className="text-primary-9 text-[14px] leading-[19px] font-semibold">
                    {w.spec.title}
                  </span>
                  {w.spec.description && (
                    <span className="text-neutral-4 line-clamp-2 text-[12px] leading-[17px]">
                      {plainFirstLine(w.spec.description)}
                    </span>
                  )}
                  <span className="text-neutral-4 text-[11px] leading-[15px] font-semibold">
                    {w.spec.steps.length} steps
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const loadPdf = () => import('@/features/learn/walkthroughs/pdf');

function useWalkthroughPdf(walkthrough: TWalkthrough, wanted: boolean) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!wanted) return;
    let gone = false;
    let made: string | null = null;
    loadPdf()
      .then(({ makeWalkthroughPdf }) => makeWalkthroughPdf(walkthrough))
      .then(
        (pdf) => {
          if (gone) return;
          made = URL.createObjectURL(pdf);
          setUrl(made);
          setFailed(false);
        },
        () => {
          if (!gone) setFailed(true);
        }
      );
    return () => {
      gone = true;
      setUrl(null);
      if (made) URL.revokeObjectURL(made);
    };
  }, [wanted, walkthrough]);
  return { url, failed };
}

export function WalkthroughCard({
  walkthrough,
  className,
}: {
  walkthrough: TWalkthrough;
  className?: string;
}) {
  const { spec, shot } = walkthrough;
  const frames = walkthroughFrames(walkthrough);
  const { virtualLabId, projectId } = useWorkspace();
  const [pinned, setPinned] = useAtom(pinnedWalkthroughAtom);
  const [at, setAt] = useState(0);
  const now = frames[at];
  const last = at === frames.length - 1;
  const next = () => setAt((i) => Math.min(i + 1, frames.length - 1));
  const [playing, setPlaying] = useState(false);
  const time = playing ? frameTime(now) : null;
  useEffect(() => {
    if (time === null) return;
    const timer = setTimeout(() => {
      if (last) setPlaying(false);
      else setAt((i) => i + 1);
    }, time);
    return () => clearTimeout(timer);
  }, [time, last]);
  const play = () => {
    if (last) setAt(0);
    setPlaying((on) => !on || last);
  };
  const [view, setView] = useState<TWalkthroughView>(WalkthroughView.Steps);
  const pdf = useWalkthroughPdf(walkthrough, view === WalkthroughView.Pdf);
  const tryIt = pageHref(spec.page, `${config.ROOT_ROUTE}/${virtualLabId}/${projectId}`);

  const [strip, setStrip] = useState<CarouselApi>();
  useEffect(() => {
    if (!strip) return;
    const seen = strip.slidesInView();
    if (seen.includes(now.step)) return;
    const slide = strip.slideNodes()[0]?.offsetWidth ?? 1;
    const fit = Math.max(Math.floor(strip.rootNode().clientWidth / slide), 1);
    const target = now.step < Math.min(...seen) ? now.step : now.step - fit + 1;
    strip.scrollTo(Math.min(Math.max(target, 0), strip.scrollSnapList().length - 1));
  }, [strip, now.step]);
  useEffect(() => {
    if (!strip) return;
    const root = strip.rootNode();
    let last = Number.NEGATIVE_INFINITY;
    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      event.preventDefault();
      if (event.timeStamp - last < WHEEL_NOTCH_MS) return;
      last = event.timeStamp;
      if (event.deltaY > 0) strip.scrollNext();
      else strip.scrollPrev();
    };
    root.addEventListener('wheel', onWheel, { passive: false });
    return () => root.removeEventListener('wheel', onWheel);
  }, [strip]);

  if (pinned?.id === walkthrough.id) {
    return (
      <section
        data-testid="learn-walkthrough-pinned"
        className={cn(className, 'flex flex-col items-center justify-center gap-[14px] p-[28px]')}
      >
        <RiPushpinLine className="text-primary-9 size-[34px]" />
        <h1 className="text-primary-9 text-center text-[22px] leading-[28px] font-bold">
          {spec.title} is pinned
        </h1>
        <p className="text-neutral-4 max-w-[420px] text-center text-[14px] leading-[20px]">
          It stays on the right of the screen while you use the platform. Open it there to follow it
          over any page.
        </p>
        <button
          type="button"
          data-testid="learn-walkthrough-unpin"
          onClick={() => {
            setAt(Math.min(Math.max(pinned.at, 0), frames.length - 1));
            setView(WalkthroughView.Steps);
            setPinned(null);
          }}
          className={BUTTON_DARK}
        >
          <RiUnpinLine className="size-[16px]" />
          Unpin and show it here
        </button>
      </section>
    );
  }

  return (
    <section
      data-testid="learn-walkthrough-card"
      className={cn(
        className,
        'flex flex-col gap-[14px] px-[28px] pt-[18px] pb-[18px] max-md:px-[14px] lg:overflow-hidden'
      )}
    >
      <header
        data-learn="head"
        className="flex shrink-0 flex-wrap items-end justify-between gap-x-[20px] gap-y-[8px]"
      >
        <div className="flex min-w-0 flex-col gap-[5px]">
          <p className="text-neutral-4 text-[12.5px] leading-[17px]">
            {view === WalkthroughView.Steps
              ? `Walkthrough · step ${now.step + 1} of ${spec.steps.length}`
              : `Walkthrough · ${spec.steps.length} steps`}
          </p>
          <h1 className="text-primary-9 text-[28px] leading-[34px] font-bold">{spec.title}</h1>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-[8px]">
          <div className="border-neutral-2 flex rounded-full border p-[3px]" role="tablist">
            {Object.values(WalkthroughView).map((v) => (
              <button
                key={v}
                type="button"
                role="tab"
                aria-selected={view === v}
                data-testid={`learn-walkthrough-view-${v}`}
                onClick={() => setView(v)}
                className={cn(
                  'h-[30px] rounded-full px-[14px] text-[13px] font-semibold transition-colors',
                  view === v ? 'bg-primary-9 text-white' : 'text-primary-8 hover:bg-primary-0'
                )}
              >
                {VIEW_LABEL[v]}
              </button>
            ))}
          </div>
          {view === WalkthroughView.Pdf && pdf.url && (
            <a
              href={pdf.url}
              download={`${walkthrough.id}.pdf`}
              data-testid="learn-walkthrough-download"
              className={BUTTON_GO}
            >
              <RiDownloadLine className="size-[16px]" />
              Download
            </a>
          )}
          {view === WalkthroughView.Steps && (
            <>
              <button
                type="button"
                data-testid="learn-walkthrough-play"
                aria-label={playing ? 'Pause' : 'Play'}
                aria-pressed={playing}
                title={playing ? 'Pause' : 'Play it through'}
                onClick={play}
                className="border-neutral-2 text-primary-8 hover:bg-primary-0 flex size-[38px] items-center justify-center rounded-full border"
              >
                {playing ? (
                  <RiPauseFill className="size-[18px]" />
                ) : (
                  <RiPlayFill className="size-[18px]" />
                )}
              </button>
              <button
                type="button"
                data-testid="learn-walkthrough-back"
                disabled={at === 0}
                onClick={() => setAt((i) => Math.max(i - 1, 0))}
                className={BUTTON_GHOST}
              >
                <RiArrowLeftLine className="size-[16px]" />
                Back
              </button>
              {last ? (
                <Link href={tryIt} data-testid="learn-walkthrough-try" className={BUTTON_GO}>
                  Try it yourself
                  <RiArrowRightLine className="size-[16px]" />
                </Link>
              ) : (
                <button
                  type="button"
                  data-testid="learn-walkthrough-next"
                  onClick={next}
                  className={BUTTON_DARK}
                >
                  Next
                  <RiArrowRightLine className="size-[16px]" />
                </button>
              )}
            </>
          )}
          <button
            type="button"
            aria-label="Pin to the side"
            title="Pin to the side, to follow it over any page"
            data-testid="learn-walkthrough-pin"
            onClick={() => setPinned({ id: walkthrough.id, at, open: false })}
            className="border-neutral-2 text-primary-8 hover:bg-primary-0 flex size-[38px] items-center justify-center rounded-full border"
          >
            <RiPushpinLine className="size-[18px]" />
          </button>
        </div>
      </header>

      {view === WalkthroughView.Pdf && (
        <div
          data-testid="learn-walkthrough-pdf"
          className="lg:min-h-0 lg:flex-1 lg:[container-type:size]"
        >
          {pdf.url && <WalkthroughPdfView url={pdf.url} />}
          {!pdf.url && !pdf.failed && (
            <Skeleton className="aspect-[842/595] w-full rounded-[14px]" />
          )}
          {pdf.failed && (
            <p className="text-neutral-4 p-10 text-center text-[15px]">
              The PDF could not be made.
            </p>
          )}
        </div>
      )}
      {view === WalkthroughView.Steps && (
        <>
          <div className={STAGE}>
            <WalkthroughStage
              walkthrough={walkthrough}
              at={at}
              onNext={next}
              playing={time}
              style={fitted(shot.w, shot.h)}
            />
          </div>

          <Carousel
            data-testid="learn-walkthrough-steps"
            opts={STRIP_OPTIONS}
            plugins={STRIP_PLUGINS}
            setApi={setStrip}
            className="group/strip shrink-0"
          >
            <CarouselContent className="-ml-[12px] pt-[2px] pb-[10px]">
              {spec.steps.map((step, s) => {
                const on = s === now.step;
                const first = frames.findIndex((f) => f.step === s);
                return (
                  <CarouselItem
                    // biome-ignore lint/suspicious/noArrayIndexKey: steps have no id; their place is their identity
                    key={s}
                    className="basis-[264px] pl-[12px]"
                  >
                    <div
                      className={cn(
                        'flex h-full flex-col gap-[2px] rounded-[12px] border p-[8px] transition-[border-color,background-color,box-shadow] duration-300',
                        on
                          ? 'border-primary-8 bg-primary-0 shadow-[0_8px_20px_-10px_rgb(0_39_102/0.45)]'
                          : 'border-neutral-1 hover:border-neutral-2 bg-white'
                      )}
                    >
                      <button
                        type="button"
                        aria-current={on ? 'step' : undefined}
                        onClick={() => setAt(first)}
                        className="text-primary-9 mb-[2px] flex items-center gap-[10px] px-[4px] text-left text-[14px] leading-[19px] font-bold"
                      >
                        <span
                          className={cn(
                            'flex size-[26px] shrink-0 items-center justify-center rounded-full text-[13px]',
                            on ? 'bg-primary-9 text-white' : 'bg-primary-0 text-primary-9'
                          )}
                        >
                          {s + 1}
                        </span>
                        {stepTitle(spec, s)}
                      </button>
                      {step.actions.map((_, a) => {
                        const frame = frames[first + a];
                        const here = on && a === now.index;
                        return (
                          <button
                            // biome-ignore lint/suspicious/noArrayIndexKey: actions have no id; their place is their identity
                            key={a}
                            type="button"
                            onClick={() => setAt(first + a)}
                            className={cn(
                              'rounded-[8px] px-[8px] py-[3px] text-left text-[13px] leading-[18px] transition-colors',
                              here
                                ? 'bg-secondary-0 text-green-main font-semibold'
                                : 'text-neutral-4 hover:bg-neutral-1'
                            )}
                          >
                            {frame.label}
                          </button>
                        );
                      })}
                    </div>
                  </CarouselItem>
                );
              })}
            </CarouselContent>
            <StripEnds />
          </Carousel>
        </>
      )}
    </section>
  );
}
