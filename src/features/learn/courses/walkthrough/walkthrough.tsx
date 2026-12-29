'use client';

/**
 * Minimalist left-to-right walkthrough: one idea per slide, arrow keys or the
 * edge buttons to move. Only the current slide is mounted, so at most one
 * widget animation loop runs at a time. Each Learn course is a deck of slides
 * played through it.
 */

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { match } from 'ts-pattern';

import CourseFigure from '@/features/learn/courses/components/course-figure';
import { isCourseWidget, type TCourseWidget } from '@/features/learn/courses/registry';
import { savedTypewriter, subscribe } from '@/features/learn/courses/settings';
import { type ISlideTerm, TermText, TypedWords } from '@/features/learn/courses/walkthrough/terms';
import ChargeWidget from '@/features/learn/courses/widgets/basics/charge-widget';
import ExcitationWidget from '@/features/learn/courses/widgets/basics/excitation-widget';
import MorphologyFigure from '@/features/learn/courses/widgets/basics/morphology-figure';
import NernstWidget from '@/features/learn/courses/widgets/basics/nernst-widget';
import RcWidget from '@/features/learn/courses/widgets/basics/rc-widget';
import RestingWidget from '@/features/learn/courses/widgets/basics/resting-widget';
import Cortex, {
  isCortexStep,
  type TCortexStep,
} from '@/features/learn/courses/widgets/cortex/cortex';
import Heuristics from '@/features/learn/courses/widgets/heuristics/heuristics';
import { isStage, type TStage } from '@/features/learn/courses/widgets/heuristics/shared';
import NeuronWidget from '@/features/learn/courses/widgets/neuron-widget';
import CalciumPlasticityWidget from '@/features/learn/courses/widgets/synapse/calcium-plasticity-widget';
import TsodyksMarkramWidget from '@/features/learn/courses/widgets/synapse/tsodyks-markram-widget';
import { cn } from '@/utils/css-class';

export interface ISlide {
  /** Large line — the spoken sentence. */
  say: string;
  /** Optional second line, set like the first. */
  note?: string;
  /** What a course's buddy, where it has one, says on this slide. */
  buddy?: string;
  /** A figure: one of the stages the heuristic figure runs across, or a course's figure. */
  widget?:
    | TStage
    | TCortexStep
    | TCourseWidget
    | 'charge'
    | 'nernst'
    | 'resting'
    | 'rc'
    | 'morphology'
    | 'excitation'
    | 'ais'
    | 'neuron'
    | 'synapse-short'
    | 'synapse-long';
  /** A closing link: to another course, by its id, or, naming none, to the Learn page. */
  cta?: { label: string; course?: string };
  /** The name of the part of the course this slide starts: marked along the slides' bar, and named there on hover. */
  section?: string;
}

/**
 * Whether a touch belongs to what it starts on rather than to the swipe between slides: a control
 * such as a slider, or something scrolling sideways, anywhere between it and the deck.
 */
function ownTouch(target: EventTarget, deck: Element) {
  for (
    let el = target instanceof Element ? target : null;
    el && el !== deck;
    el = el.parentElement
  ) {
    if (
      el.matches(
        'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [data-own-touch]'
      )
    )
      return true;
    if (el.scrollWidth > el.clientWidth && /auto|scroll/.test(getComputedStyle(el).overflowX))
      return true;
  }
  return false;
}

export default function Walkthrough({
  slides,
  typewriter = false,
  startAt = 0,
  home,
  onSlide,
  ctaHref,
  terms,
}: {
  /** The slides to step through. */
  slides: ISlide[];
  /**
   * Whether these slides may type out, with that setting on: wholly, line then
   * note; or `"titles"`, each slide's line, its note fading in once the line is there.
   */
  typewriter?: boolean | 'titles';
  /** The slide to open on, as left last time. It is shown whole, as a slide you come back to. */
  startAt?: number;
  /** Where ← goes from the first slide, and the header's link: the Learn page the course was opened from. */
  home: string;
  /** Told each slide as it is shown, to keep the learner's place. */
  onSlide?: (index: number) => void;
  /** Where a closing link goes: the course it names, or, naming none, the Learn page. */
  ctaHref?: (course?: string) => string;
  /** The terms the slides' titles explain, each opening a pop-up: what it means, and the equations it is in. */
  terms?: readonly ISlideTerm[];
}) {
  const first = Math.min(Math.max(0, startAt), slides.length - 1);
  const [i, setI] = useState(first);
  const [dir, setDir] = useState(first > 0 ? -1 : 1);
  const router = useRouter();
  // The typewriter setting; null until hydrated, since the server can't know it.
  const typewriterOn = useSyncExternalStore<boolean | null>(subscribe, savedTypewriter, () => null);
  // While the current slide is still typing out, this shows the rest of it.
  const finishTyping = useRef<(() => void) | null>(null);
  const setFinisher = useCallback((finish: (() => void) | null) => {
    finishTyping.current = finish;
  }, []);

  const go = useCallback(
    (delta: number) => {
      // Forward on a slide that is still typing finishes it, rather than leaving it.
      if (delta > 0 && finishTyping.current) {
        finishTyping.current();
        return;
      }
      if (delta < 0 && i === 0) {
        router.push(home);
        return;
      }
      const next = Math.min(slides.length - 1, Math.max(0, i + delta));
      if (next === i) return;
      setDir(delta > 0 ? 1 : -1);
      setI(next);
    },
    [i, home, router, slides.length]
  );

  useEffect(() => {
    onSlide?.(i);
  }, [i, onSlide]);

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      const tag = (ev.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      match(ev.key)
        .with('ArrowRight', 'PageDown', () => {
          ev.preventDefault();
          go(1);
        })
        .with('ArrowLeft', 'PageUp', () => {
          ev.preventDefault();
          go(-1);
        })
        .otherwise(() => {});
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go]);

  // horizontal swipe, with one finger, and not one dragging a slider or scrolling something sideways
  const touchX = useRef<number | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    touchX.current =
      e.touches.length === 1 && !ownTouch(e.target, e.currentTarget)
        ? (e.touches[0]?.clientX ?? null)
        : null;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchX.current === null) return;
    const dx = (e.changedTouches[0]?.clientX ?? touchX.current) - touchX.current;
    if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
    touchX.current = null;
  };

  const s = slides[i];
  const wide = Boolean(s.widget);
  // the course's parts, each where it starts along the bar
  const sections = slides.flatMap((slide, k) =>
    slide.section ? [{ k, name: slide.section }] : []
  );
  const n = slides.length;
  // the left of the kth slide's dash: the dashes share the bar, 6 px (gap-1.5) apart
  const dashLeft = (k: number) => `calc(${k} * ((100% - ${(n - 1) * 6}px) / ${n}) + ${k * 6}px)`;
  // where each part's name goes, always shown: above the bar or below it, by turns, over its tick — reading on from it
  // where there is room, or slid back along it where the next name or the bar's end is in the way — so that no two in a
  // row overlap; and, where neither row has room for all of it, cut short. Laid out from the bar's end back, so that
  // names crowded near it make room by sliding back; once the bar has a width, and again whenever it changes.
  const barRef = useRef<HTMLDivElement>(null);
  const nameRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [places, setPlaces] = useState<{ below: boolean; left: number; max?: number }[]>([]);
  const partNames = sections.map(({ name }) => name).join('|');
  // biome-ignore lint/correctness/useExhaustiveDependencies: laid out again only when the parts or the slide count change
  useLayoutEffect(() => {
    const bar = barRef.current;
    if (!bar) return undefined;
    const lay = () => {
      const width = bar.clientWidth;
      const slot = (width - (n - 1) * 6) / n + 6;
      // in each row, how far right a name may still reach, px
      const limit = [width, width];
      const next: { below: boolean; left: number; max?: number }[] = [];
      for (let j = sections.length - 1; j >= 0; j--) {
        const x = sections[j].k * slot;
        const span = (nameRefs.current[j]?.scrollWidth ?? 0) + 2;
        // as far right as it can start, still over its tick and short of the next name in the row
        const fit = (row: number) => {
          const at = Math.min(x, limit[row] - span);
          return at >= x - span && at >= 0 ? at : null;
        };
        const row = [j % 2, 1 - (j % 2)].find((r) => fit(r) !== null);
        if (row !== undefined) {
          const at = fit(row) ?? x;
          limit[row] = at - 10;
          next[j] = { below: row === 1, left: at };
          continue;
        }
        // no room for all of it: in the row with more, from its tick — or as far back as that row allows — cut short
        const more = limit[0] >= limit[1] ? 0 : 1;
        const at = Math.max(0, Math.min(x, limit[more] - 28));
        next[j] = { below: more === 1, left: at, max: Math.max(28, limit[more] - at) };
        limit[more] = at - 10;
      }
      setPlaces(next);
    };
    lay();
    const watch = new ResizeObserver(lay);
    watch.observe(bar);
    return () => watch.disconnect();
  }, [n, partNames]);
  // Typed out on the way forward only: a slide you go back to is as you left it.
  const typing = !!typewriter && typewriterOn === true && dir > 0;

  return (
    <div
      className="flex min-h-[calc(100dvh-var(--chrome-h))] flex-col"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      {/* pr-16 keeps the slide count clear of the settings button. */}
      <header className="flex items-center justify-between py-4 pr-16 pl-5 text-[11px] tracking-widest text-slate-600 uppercase">
        <Link href={home} className="font-mono hover:text-slate-400">
          ← learn
        </Link>
        <span className="font-mono">
          {String(i + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
        </span>
      </header>

      {/* A slide with a figure has its words up near the header, and the figure in the middle of the room below. */}
      <main
        className={cn(
          'relative flex flex-1 justify-center px-6',
          wide ? 'items-stretch pt-[3vh] pb-4' : 'items-center py-4'
        )}
      >
        <button
          type="button"
          onClick={() => go(-1)}
          aria-label="Previous"
          className="absolute left-1 top-1/2 -translate-y-1/2 px-3 py-6 text-2xl text-slate-700 transition-colors hover:text-slate-300 disabled:opacity-0"
        >
          ‹
        </button>
        <button
          type="button"
          onClick={() => go(1)}
          disabled={i === slides.length - 1}
          aria-label="Next"
          className="absolute right-1 top-1/2 -translate-y-1/2 px-3 py-6 text-2xl text-slate-700 transition-colors hover:text-slate-300 disabled:opacity-0"
        >
          ›
        </button>

        <div className={cn('flex w-full flex-col', wide ? 'max-w-5xl gap-5' : 'max-w-4xl gap-4')}>
          <div
            key={i}
            className={cn(
              'flex flex-col',
              wide ? 'gap-5' : 'gap-4',
              dir > 0 ? 'animate-slide-in-right' : 'animate-slide-in-left'
            )}
          >
            <SlideText
              key={typing ? 'typing' : 'still'}
              slide={s}
              wide={wide}
              typing={typing}
              typeNote={typewriter === true}
              pending={!!typewriter && typewriterOn === null}
              onFinisher={setFinisher}
              terms={terms}
            />

            {s.widget === 'charge' && <ChargeWidget />}
            {s.widget === 'nernst' && <NernstWidget />}
            {s.widget === 'resting' && <RestingWidget />}
            {s.widget === 'rc' && <RcWidget />}
            {s.widget === 'morphology' && <MorphologyFigure mode="gallery" />}
            {s.widget === 'excitation' && <ExcitationWidget />}
            {s.widget === 'ais' && <MorphologyFigure mode="ais" />}
            {s.widget === 'neuron' && <NeuronWidget />}
            {s.widget === 'synapse-short' && <TsodyksMarkramWidget />}
            {s.widget === 'synapse-long' && <CalciumPlasticityWidget />}

            {s.cta && (
              <Link
                href={ctaHref ? ctaHref(s.cta.course) : home}
                className={cn(
                  'w-fit rounded-lg bg-sky-500 px-4 py-2 text-sm font-medium text-slate-950 hover:bg-sky-400',
                  wide ? '' : 'self-end'
                )}
              >
                {s.cta.label} →
              </Link>
            )}
          </div>

          {/* One figure across several slides, outside the slide that changes: it stays put while the words
              move, and goes on from where the last slide left it — or, come back to, eases back. */}
          {isStage(s.widget) && <Heuristics stage={s.widget} back={dir < 0} />}
          {isCortexStep(s.widget) && <Cortex step={s.widget} back={dir < 0} />}
          {isCourseWidget(s.widget) && <CourseFigure widget={s.widget} back={dir < 0} />}
        </div>
      </main>

      {/* One footer round both bars, straight after the slides: the figures fade out above whatever follows `main`, and a
          bar that is not on show has no place to fade above, so they would fade out altogether */}
      <footer>
        {/* On a phone a bar of its own (the dashes and their 6 px gaps outgrow its width on a long course, which widened
            the page, shrank the slides and stopped the swipes between them) */}
        <PhoneTimeline
          n={n}
          i={i}
          sections={sections}
          onPick={(k) => {
            setDir(k > i ? 1 : -1);
            setI(k);
          }}
        />
        {/* The footer's padding is room for the parts' names, above the bar and below it. */}
        <div className="flex items-center justify-between gap-4 px-5 pt-7 pb-7 max-sm:hidden">
          <div
            ref={barRef}
            className="relative flex flex-1 gap-1.5"
            role="tablist"
            aria-label="Slides"
          >
            {slides.map((_, k) => (
              <button
                type="button"
                key={k}
                onClick={() => {
                  setDir(k > i ? 1 : -1);
                  setI(k);
                }}
                role="tab"
                aria-selected={k === i}
                aria-label={`Slide ${k + 1}`}
                className={cn(
                  'h-0.5 flex-1 rounded-full transition-colors',
                  k <= i ? 'bg-sky-400/80' : 'bg-slate-800'
                )}
              />
            ))}
            {sections.map(({ k, name }, j) => {
              const place = places[j];
              const below = place?.below ?? j % 2 === 1;
              // the part the slide on show is in, picked out
              const here = k <= i && (sections[j + 1]?.k ?? n) > i;
              return (
                <span key={`part-${k}`}>
                  {/* a tick from the bar, up or down to the name */}
                  <span
                    aria-hidden="true"
                    className={cn(
                      'pointer-events-none absolute h-2 w-0.5 rounded-full',
                      below ? 'top-1' : 'bottom-1',
                      k <= i ? 'bg-sky-400' : 'bg-slate-500'
                    )}
                    style={{ left: dashLeft(k) }}
                  />
                  <button
                    type="button"
                    ref={(el) => {
                      nameRefs.current[j] = el;
                    }}
                    onClick={() => {
                      setDir(k > i ? 1 : -1);
                      setI(k);
                    }}
                    title={name}
                    aria-label={`${name}, from slide ${k + 1}`}
                    className={cn(
                      'absolute overflow-hidden text-[11px] leading-[13px] text-ellipsis whitespace-nowrap transition-colors',
                      below ? 'top-3' : 'bottom-3',
                      here ? 'text-sky-300' : 'text-slate-400 hover:text-slate-200'
                    )}
                    style={{
                      left: place ? place.left : dashLeft(k),
                      maxWidth: place?.max,
                    }}
                  >
                    {name}
                  </button>
                </span>
              );
            })}
          </div>
          <span className="font-mono text-[10px] text-slate-600">← →</span>
        </div>
      </footer>
    </div>
  );
}

/**
 * The slides' bar on a phone, in the desktop bar's manner: thin dashes 6 px apart, but one to a part rather than one
 * to a slide (a long course's would not fit), each as long as its part, filled up to the slide on show. Over them, in
 * the header's small capitals, the part on show, which opens the list of parts to jump to, and which part it is. The
 * dashes are dragged along, or tapped, to go to a slide; the swipes between slides leave them alone.
 */
function PhoneTimeline({
  n,
  i,
  sections,
  onPick,
}: {
  n: number;
  i: number;
  sections: { k: number; name: string }[];
  onPick: (k: number) => void;
}) {
  const [listOpen, setListOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const dashRefs = useRef<(HTMLDivElement | null)[]>([]);
  const part = sections.findLastIndex(({ k }) => k <= i);
  // the parts as runs of slides, any before the first part's start a run of its own
  const starts = [...(sections[0]?.k ? [0] : []), ...sections.map(({ k }) => k)];
  const runs = (starts.length ? starts : [0]).map((start, j, all) => ({
    start,
    end: all[j + 1] ?? n,
  }));
  // the slide under `clientX`: in the dash it is over, or the nearest, as far along it as it is
  const at = (clientX: number) => {
    let best = i;
    let gap = Infinity;
    runs.forEach(({ start, end }, j) => {
      const box = dashRefs.current[j]?.getBoundingClientRect();
      if (!box) return;
      const off =
        clientX < box.left ? box.left - clientX : clientX > box.right ? clientX - box.right : 0;
      if (off >= gap) return;
      gap = off;
      const f = box.width ? Math.min(0.999, Math.max(0, (clientX - box.left) / box.width)) : 0;
      best = start + Math.floor(f * (end - start));
    });
    return best;
  };
  const pick = (k: number) => {
    if (k !== i) onPick(k);
  };
  const pad = (k: number) => String(k).padStart(2, '0');
  return (
    <div
      data-own-touch
      className="relative px-5 pt-1 pb-[calc(env(safe-area-inset-bottom)+12px)] sm:hidden"
    >
      {listOpen && (
        <>
          <button
            type="button"
            aria-label="Close the parts"
            className="fixed inset-0 z-40 cursor-default"
            onClick={() => setListOpen(false)}
          />
          <div className="absolute inset-x-3 bottom-full z-50 mb-1 max-h-[60dvh] overflow-y-auto rounded-xl border border-slate-800 bg-slate-950/95 px-2 pt-3 pb-2 shadow-2xl backdrop-blur">
            <div className="px-3 pb-2 font-mono text-[10px] tracking-widest text-slate-600 uppercase">
              Parts
            </div>
            {sections.map(({ k, name }, j) => (
              <button
                type="button"
                key={k}
                onClick={() => {
                  setListOpen(false);
                  pick(k);
                }}
                className={cn(
                  'flex w-full items-baseline gap-3 rounded-lg px-3 py-2 text-left text-[13px] transition-colors',
                  j === part ? 'text-sky-300' : 'text-slate-400 hover:text-slate-200'
                )}
              >
                <span className="w-6 shrink-0 font-mono text-[10px] text-slate-600">
                  {pad(j + 1)}
                </span>
                <span className="min-w-0 flex-1">{name}</span>
                <span className="shrink-0 font-mono text-[10px] text-slate-600">{pad(k + 1)}</span>
              </button>
            ))}
          </div>
        </>
      )}
      <div className="flex items-center justify-between gap-3">
        {sections.length > 0 ? (
          <button
            type="button"
            onClick={() => setListOpen((o) => !o)}
            aria-expanded={listOpen}
            className="flex min-w-0 items-center gap-1.5 text-[11px] leading-[13px] text-sky-300"
          >
            <span className="truncate">{part >= 0 ? sections[part].name : 'Parts'}</span>
            <span
              aria-hidden
              className={cn(
                'text-[8px] text-slate-500 transition-transform',
                listOpen ? 'rotate-180' : ''
              )}
            >
              ▲
            </span>
          </button>
        ) : (
          <span />
        )}
        {part >= 0 && (
          <span className="shrink-0 font-mono text-[10px] tracking-widest text-slate-600 uppercase">
            {pad(part + 1)} / {pad(sections.length)}
          </span>
        )}
      </div>
      <div
        role="slider"
        tabIndex={0}
        aria-label="Slides"
        aria-valuemin={1}
        aria-valuemax={n}
        aria-valuenow={i + 1}
        className="relative flex h-6 touch-none items-center gap-1.5"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setDragging(true);
          pick(at(e.clientX));
        }}
        onPointerMove={(e) => {
          if (dragging) pick(at(e.clientX));
        }}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
      >
        {runs.map(({ start, end }, j) => {
          const filled = Math.min(1, Math.max(0, (i + 1 - start) / (end - start)));
          const here = i >= start && i < end;
          return (
            <div
              key={start}
              ref={(el) => {
                dashRefs.current[j] = el;
              }}
              className="relative h-full min-w-1"
              style={{ flexGrow: end - start, flexBasis: 0 }}
            >
              <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-slate-800" />
              <span
                className="absolute top-1/2 left-0 h-0.5 -translate-y-1/2 rounded-full bg-sky-400/80 transition-[width] duration-200"
                style={{ width: `${filled * 100}%` }}
              />
              {/* the slide on show, a short upright mark, taller while dragged */}
              {here && (
                <span
                  aria-hidden
                  className={cn(
                    'absolute top-1/2 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-sky-300 transition-[height]',
                    dragging ? 'h-4' : 'h-2'
                  )}
                  style={{ left: `${((i - start + 0.5) / (end - start)) * 100}%` }}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Milliseconds per character, punctuation included: it types straight through. */
const TYPE_MS = 35;

/**
 * A slide's large line and note. With `typing`, they appear a character at a
 * time, the note after the line — or, without `typeNote`, only the line types,
 * and the note fades in once it is there; `onFinisher` is handed a way to skip
 * to the end for as long as there is any typing left. Keyed by its caller, so
 * turning the typewriter on or off starts it afresh.
 */
function SlideText({
  slide,
  wide,
  typing,
  typeNote,
  pending,
  onFinisher,
  terms,
}: {
  slide: ISlide;
  wide: boolean;
  typing: boolean;
  typeNote: boolean;
  /** Before hydration, with the setting not yet known: hidden by CSS if it turns out to be on. */
  pending: boolean;
  onFinisher: (finish: (() => void) | null) => void;
  /** The terms the line explains: buttons, once it has typed. */
  terms?: readonly ISlideTerm[];
}) {
  const chars = useMemo(
    () => Array.from(slide.say + (typeNote ? (slide.note ?? '') : '')),
    [slide, typeNote]
  );
  const sayLength = useMemo(() => Array.from(slide.say).length, [slide]);
  const total = chars.length;
  const [count, setCount] = useState(typing ? 0 : total);
  const done = count >= total;
  // Kept to the clock, not to the timer: on a slide whose figure keeps the page busy the timer fires late, and
  // the typing catches up rather than slowing down.
  const began = useRef<number | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: each new count re-arms the timer for the next character
  useEffect(() => {
    if (done) return;
    const timer = setTimeout(() => {
      if (began.current === null) began.current = performance.now() - TYPE_MS;
      const due = Math.floor((performance.now() - began.current) / TYPE_MS);
      setCount((c) => Math.min(total, Math.max(c + 1, due)));
    }, TYPE_MS);
    return () => clearTimeout(timer);
  }, [count, done, total]);

  useEffect(() => {
    if (done) return;
    onFinisher(() => setCount(total));
    return () => onFinisher(null);
  }, [done, total, onFinisher]);

  const sayShown = Math.min(count, sayLength);
  // The line and the note are set alike — typeface, size and colour — and told
  // apart only by where they sit.
  const textStyle = cn(
    'font-semibold tracking-tight text-slate-100',
    wide ? 'text-xl sm:text-2xl' : 'text-3xl leading-tight sm:text-4xl'
  );
  // Unless the "quieter notes" setting is on: then the note steps back, a size
  // below the line and in grey.
  const quiet = wide
    ? 'quiet-notes:text-sm quiet-notes:text-slate-400 quiet-notes:sm:text-sm'
    : 'quiet-notes:text-xl quiet-notes:leading-snug quiet-notes:text-slate-400 quiet-notes:sm:max-w-xl quiet-notes:sm:text-2xl';

  return (
    <>
      <h1
        data-slide-say
        data-typewriter-pending={pending || undefined}
        className={cn('text-balance whitespace-pre-line', textStyle, wide ? '' : 'max-w-2xl')}
      >
        {typing && !done && count <= sayLength ? (
          <Typed text={slide.say} shown={sayShown} caret terms={terms} />
        ) : (
          <TermText text={slide.say} terms={terms} />
        )}
      </h1>
      {slide.note && (
        // On a text slide the note answers from below and to the right, the
        // line having the upper left; above a widget it stays put.
        <p
          data-slide-note
          data-typewriter-pending={pending || undefined}
          className={cn(
            'text-pretty',
            textStyle,
            wide ? 'max-w-3xl' : 'mt-6 max-w-[85%] self-end sm:mt-10 sm:max-w-2xl',
            quiet,
            typing && !typeNote
              ? ['transition-opacity duration-500', done ? 'opacity-100' : 'opacity-0']
              : ''
          )}
        >
          {typing && typeNote ? (
            <Typed text={slide.note} shown={count - sayShown} caret={!done && count > sayLength} />
          ) : (
            slide.note
          )}
        </p>
      )}
    </>
  );
}

/**
 * `text` with only its first `shown` characters visible. The rest is laid out
 * invisibly, so the lines already break where they will end up and nothing
 * reflows as it types; a screen reader gets all of it at once. Its `terms`
 * look as they will once it has typed.
 */
function Typed({
  text,
  shown,
  caret,
  terms,
}: {
  text: string;
  shown: number;
  caret: boolean;
  terms?: readonly ISlideTerm[];
}) {
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        <TypedWords text={text} shown={shown} caret={caret} terms={terms} />
      </span>
    </>
  );
}
