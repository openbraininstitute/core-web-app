'use client';

import {
  RiArrowLeftLine,
  RiArrowLeftSLine,
  RiArrowRightLine,
  RiArrowRightSLine,
  RiDownloadLine,
  RiPushpinLine,
  RiUnpinLine,
} from '@remixicon/react';
import { WheelGesturesPlugin } from 'embla-carousel-wheel-gestures';
import { useAtom } from 'jotai';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

import { config } from '@/config';
import { listBox } from '@/features/learn/helpers';
import {
  PlayButton,
  WalkthroughProgress,
  WalkthroughStage,
} from '@/features/learn/walkthroughs/components/walkthrough-stage';
import { WalkthroughView } from '@/features/learn/walkthroughs/constants';
import { WALKTHROUGHS } from '@/features/learn/walkthroughs/content';
import {
  pageHref,
  plainFirstLine,
  stepTitle,
  walkthroughFrames,
} from '@/features/learn/walkthroughs/helpers';
import { useAutoplay } from '@/features/learn/walkthroughs/hooks/use-autoplay';
import { useWalkthroughPdf } from '@/features/learn/walkthroughs/hooks/use-walkthrough-pdf';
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
import { PillTabs, PillTabsList, PillTabsTrigger } from '@/ui/molecules/tabs';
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
const BAR_SPACE = 46;
const fitted = (w: number, h: number) => ({
  width: `min(100%, calc((100cqh - ${BAR_SPACE}px) * ${w} / ${h}))`,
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

const ACTION =
  'h-[38px] gap-[6px] rounded-full px-[16px] text-[13px] font-semibold shadow-none has-[>svg]:px-[16px]';
const ACTION_GHOST = cn(
  ACTION,
  'text-primary-8 hover:bg-primary-0 hover:text-primary-8 active:bg-primary-0 disabled:opacity-40'
);
const ACTION_DARK = cn(ACTION, 'hover:bg-primary-8');
const ACTION_GO = cn(ACTION, 'bg-secondary-2 text-white! hover:bg-green-main');
const ICON_ACTION = cn(ACTION_GHOST, 'size-[38px] px-0 has-[>svg]:px-0');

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
              <Button
                variant="icon"
                aria-pressed={on}
                data-learn="row"
                data-testid={`learn-walkthrough-${w.id}`}
                onClick={() => onSelect(w.id)}
                className={cn(
                  'h-auto w-full justify-start gap-[14px] rounded-[12px] p-[12px] text-left font-normal whitespace-normal transition-shadow',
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
              </Button>
            </li>
          );
        })}
      </ul>
    </div>
  );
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
  const [view, setView] = useState<TWalkthroughView>(WalkthroughView.Steps);
  const { time, toggle: play } = useAutoplay({
    at,
    frames,
    playing,
    visible: view === WalkthroughView.Steps && pinned?.id !== walkthrough.id,
    goTo: setAt,
    setPlaying,
  });
  const pdf = useWalkthroughPdf(walkthrough, view === WalkthroughView.Pdf);
  const steps = view === WalkthroughView.Steps;
  const pdfPages = useRef<HTMLDivElement>(null);
  const turnPage = (by: number) => {
    const strip = pdfPages.current;
    const page = strip?.firstElementChild;
    if (!strip || !(page instanceof HTMLElement)) return;
    const gap = Number.parseFloat(getComputedStyle(strip).columnGap) || 0;
    strip.scrollBy({ left: by * (page.offsetWidth + gap), behavior: 'smooth' });
  };
  const tryIt = pageHref(spec.page, `${config.ROOT_ROUTE}/${virtualLabId}/${projectId}`);
  const controls = (
    <div data-testid="learn-walkthrough-controls" className="flex shrink-0 items-center gap-[8px]">
      {steps && (
        <PlayButton
          playing={playing}
          onClick={play}
          testId="learn-walkthrough-play"
          className={cn(ICON_ACTION, 'text-[16px]')}
        />
      )}
      <Button
        variant="outline"
        data-testid="learn-walkthrough-back"
        disabled={steps && at === 0}
        onClick={() => (steps ? setAt((i) => Math.max(i - 1, 0)) : turnPage(-1))}
        className={ACTION_GHOST}
      >
        <RiArrowLeftLine className="size-[16px]" />
        Back
      </Button>
      {steps && last ? (
        <Button asChild className={ACTION_GO}>
          <Link href={tryIt} data-testid="learn-walkthrough-try">
            Try it yourself
            <RiArrowRightLine className="size-[16px]" />
          </Link>
        </Button>
      ) : (
        <Button
          variant="outline"
          data-testid="learn-walkthrough-next"
          onClick={() => (steps ? next() : turnPage(1))}
          className={ACTION_GHOST}
        >
          Next
          <RiArrowRightLine className="size-[16px]" />
        </Button>
      )}
    </div>
  );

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
      if (!(event.deltaY > 0 ? strip.canScrollNext() : strip.canScrollPrev())) return;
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
        <Button
          data-testid="learn-walkthrough-unpin"
          onClick={() => {
            setAt(Math.min(Math.max(pinned.at, 0), frames.length - 1));
            setPlaying(pinned.playing ?? false);
            setView(WalkthroughView.Steps);
            setPinned(null);
          }}
          className={ACTION_DARK}
        >
          <RiUnpinLine className="size-[16px]" />
          Unpin and show it here
        </Button>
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
          <PillTabs value={view} onValueChange={(v) => setView(v as TWalkthroughView)}>
            <PillTabsList className="border-neutral-2 h-auto rounded-full border bg-transparent p-[3px]">
              {Object.values(WalkthroughView).map((v) => (
                <PillTabsTrigger
                  key={v}
                  value={v}
                  data-testid={`learn-walkthrough-view-${v}`}
                  className="text-primary-8 hover:bg-primary-0 data-[state=active]:bg-primary-9 h-[30px] rounded-full px-[14px] py-0 text-[13px] font-semibold first:rounded-full last:rounded-full data-[state=active]:text-white data-[state=active]:shadow-none"
                >
                  {VIEW_LABEL[v]}
                </PillTabsTrigger>
              ))}
            </PillTabsList>
          </PillTabs>
          <Button
            data-testid="learn-walkthrough-download"
            disabled={pdf.saving}
            onClick={pdf.download}
            className={ACTION_GO}
          >
            <RiDownloadLine className="size-[16px]" />
            Download
          </Button>
          <Button
            variant="outline"
            aria-label="Pin to the side"
            title="Pin to the side, to follow it over any page"
            data-testid="learn-walkthrough-pin"
            onClick={() => {
              setPinned((current) => ({
                id: walkthrough.id,
                at,
                open: true,
                playing,
                width: current?.width,
              }));
              setPlaying(false);
            }}
            className={ICON_ACTION}
          >
            <RiPushpinLine className="size-[18px]" />
          </Button>
        </div>
      </header>

      {view === WalkthroughView.Pdf && (
        <div className="flex flex-col gap-[8px] lg:min-h-0 lg:flex-1 lg:[container-type:size]">
          <div data-testid="learn-walkthrough-pdf">
            {pdf.url && <WalkthroughPdfView url={pdf.url} scrollerRef={pdfPages} />}
            {!pdf.url && !pdf.failed && (
              <Skeleton className="aspect-[842/595] w-full rounded-[14px]" />
            )}
            {pdf.failed && (
              <p className="text-neutral-4 p-10 text-center text-[15px]">
                The PDF could not be made.
              </p>
            )}
          </div>
          <div className="flex justify-end">{controls}</div>
        </div>
      )}
      {view === WalkthroughView.Steps && (
        <>
          <div className={STAGE}>
            <div className="flex flex-col gap-[8px]" style={fitted(shot.w, shot.h)}>
              <WalkthroughStage
                walkthrough={walkthrough}
                at={at}
                onNext={next}
                className="w-full"
              />
              <div className="flex items-center gap-[14px]">
                <WalkthroughProgress at={at} count={frames.length} time={time} className="flex-1" />
                {controls}
              </div>
            </div>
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
                          ? 'border-primary-8 bg-primary-0 shadow-[0_8px_20px_-10px_color-mix(in_srgb,var(--color-primary-9)_45%,transparent)]'
                          : 'border-neutral-1 hover:border-neutral-2 bg-white'
                      )}
                    >
                      <Button
                        variant="icon"
                        aria-current={on ? 'step' : undefined}
                        onClick={() => setAt(first)}
                        className="text-primary-9 mb-[2px] h-auto justify-start gap-[10px] px-[4px] py-0 text-left text-[14px] leading-[19px] font-bold whitespace-normal"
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
                      </Button>
                      {step.actions.map((_, a) => {
                        const frame = frames[first + a];
                        const here = on && a === now.index;
                        return (
                          <Button
                            // biome-ignore lint/suspicious/noArrayIndexKey: actions have no id; their place is their identity
                            key={a}
                            variant="icon"
                            onClick={() => setAt(first + a)}
                            className={cn(
                              'h-auto justify-start rounded-[8px] px-[8px] py-[3px] text-left text-[13px] leading-[18px] font-normal whitespace-normal transition-colors',
                              here
                                ? 'bg-secondary-0 text-green-main font-semibold'
                                : 'text-neutral-4 hover:bg-neutral-1'
                            )}
                          >
                            {frame.label}
                          </Button>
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
