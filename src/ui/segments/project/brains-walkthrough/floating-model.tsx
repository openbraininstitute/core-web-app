'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { mediaPathUrl } from '@/features/media/helpers';
import { cn } from '@/utils/css-class';

import type { CSSProperties, ReactNode } from 'react';

import styles from './floating-model.module.css';
import grid from './opening-grid.module.css';

/**
 * Where a floating model is, by when: in its place but not shown while its view builds it, off the page
 * for a frame once it is built, in its place while on show, and out of the page again when not.
 */
type Moves = Record<'building' | 'off' | 'in' | 'out', CSSProperties>;

/**
 * What the walkthrough tells what floats over it, how to enter it, as a click on the intro would, and how to
 * tell it that what floats over the landing is built, for the intro to come with it.
 */
type FloatingState = {
  entered: boolean;
  revealed: boolean;
  chapter: number;
  enter: () => void;
  ready: () => void;
  goTo: (id: string) => void;
};

const BUILDING: CSSProperties = { transform: 'none', opacity: 0 };
const IN: CSSProperties = { transform: 'none', opacity: 1 };

/** The microcircuit, tilted across the top left corner and running off it: in from out of that corner. */
const L6_OFF = 'translate(calc(-4.21vw - 27.6vh - 20px), calc(-3.51vw - 23.2vh - 17px))';
const L6_MOVES: Moves = {
  building: BUILDING,
  // Out along the tilted column's side, its dendrites' tips just past the corner, to come in at once.
  off: { transform: L6_OFF, opacity: 1 },
  in: IN,
  // Away with the landing, as it goes on to the first screen.
  out: { transform: 'translateY(-100vh)', opacity: 1 },
};

/**
 * The Male CNS over the landing too: in its bottom right corner, running a little off it, as the microcircuit
 * runs off the top left, clear of the landing's words, at 0.9 of its size on the first screen, about the same
 * middle (its view, a square 1.25 times the CNS, scales from its top left corner); drifting in from past that
 * corner once built.
 */
const CNS_LANDING_AT =
  'translate(calc(90vw - var(--cns-x) + var(--cns-h) * 0.0625), calc(34vh + var(--cns-h) * 0.0625)) scale(0.9)';
const CNS_ON_LANDING: CSSProperties = { transform: CNS_LANDING_AT, opacity: 1 };
const CNS_MOVES: Moves = {
  building: { transform: CNS_LANDING_AT, opacity: 0 },
  off: { transform: `${CNS_LANDING_AT} translate(22vw, 40vh)`, opacity: 1 },
  in: IN,
  out: CNS_ON_LANDING,
};

/**
 * The Male CNS on the landing alone, as the microcircuit is: away with it as it goes on to the first screen, by more
 * than a page, as its view runs off the landing's edge, by a quarter of a page at the most.
 */
const awayWithTheLanding = (at: string): CSSProperties => ({
  transform: `translateY(-125vh) ${at}`,
  opacity: 1,
});
const CNS_LANDING_MOVES: Moves = {
  ...CNS_MOVES,
  in: CNS_ON_LANDING,
  out: awayWithTheLanding(CNS_LANDING_AT),
};
/** The CNS's drift on the first screen; standing in the fly on the landing, it does not drift. */
const CNS_DRIFT: CSSProperties = { animationDuration: '13s', animationDelay: '-6s' };

/** Out of the page, or back in after it went out, as the page scrolls between the landing and the first screen. */
const GLIDE = 'transform 1000ms cubic-bezier(0.65, 0, 0.35, 1), opacity 0.6s ease-out';
/** The first way in, drifting from off the page and slowing as it comes to rest, after `ms`. */
const driftIn = (ms: number) => `transform 20s cubic-bezier(0.2, 0.55, 0.3, 1) ${ms}ms`;

/**
 * The landing's brains are images, not live views: nobody needs to turn them, and the views' packs are 31 MB together,
 * which the landing would stay for. Made by harness/phone_stills in the group, from those views, turning.
 */
const stillSet = (name: string, small: number, large: number) =>
  [
    `${mediaPathUrl(`/media/website/landing/${name}.webp`)} ${small}w`,
    `${mediaPathUrl(`/media/website/landing/${name}-large.webp`)} ${large}w`,
  ].join(', ');
const L6_SET = stillSet('landing-microcircuit', 970, 1796);
const CNS_SET = stillSet('landing-male-cns', 574, 1148);

/** A brain as an image at `at` in its box, across `sizes` of the page; built once it is in, for the intro to start with it. */
const stillView = (set: string, sizes: string, at: CSSProperties) =>
  function StillView(_started: boolean, onBuilt: () => void) {
    return (
      <div className="relative size-full">
        {/* eslint-disable-next-line @next/next/no-img-element -- Made to size, and its load is what the intro waits for. */}
        <img
          src={set.replace(/[\s,].*$/, '')}
          srcSet={set}
          sizes={sizes}
          alt=""
          draggable={false}
          onLoad={onBuilt}
          onError={onBuilt}
          className="absolute object-contain"
          style={at}
        />
      </div>
    );
  };
const WHOLE_BOX: CSSProperties = { left: 0, top: 0, width: '100%', height: '100%' };
/** Where each was in the square of the view it was made from, tilted as it was: on a large screen, that same square. */
const L6_IN_VIEW: CSSProperties = {
  left: '15.18%',
  top: '18.21%',
  width: '64.14%',
  height: '71.71%',
};
const CNS_IN_VIEW: CSSProperties = {
  left: '22.18%',
  top: '11.29%',
  width: '53.64%',
  height: '74.29%',
};
const L6_STILL = stillView(L6_SET, '93vh', L6_IN_VIEW);
const CNS_STILL = stillView(CNS_SET, '48vh', CNS_IN_VIEW);
const L6_STILL_PHONE = stillView(L6_SET, '95vw', WHOLE_BOX);
const CNS_STILL_PHONE = stillView(CNS_SET, '50vw', WHOLE_BOX);

/** A phone, or anything small held upright, where the images have places of their own. Asked once, in the browser: what floats over the page only mounts there. */
const SMALL_SCREEN =
  '(max-width: 63.999rem) and (orientation: portrait), (max-width: 63.999rem) and (pointer: coarse)';
function useSmallScreen(): boolean {
  const [small, setSmall] = useState(false);
  useEffect(() => {
    const query = window.matchMedia(SMALL_SCREEN);
    const update = () => setSmall(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return small;
}

/** The images' way in on a phone, where the landing is on a little while. */
const STILL_IN = 'transform 6s cubic-bezier(0.2, 0.55, 0.3, 1)';
const L6_STILL_MOVES: Moves = {
  ...L6_MOVES,
  off: { transform: 'translate(-60%, -60%)', opacity: 1 },
};
const CNS_STILL_MOVES: Moves = {
  building: BUILDING,
  off: { transform: 'translate(70%, 30%)', opacity: 1 },
  in: IN,
  out: { transform: 'translateY(-125vh)', opacity: 1 },
};

/** How far the pointer may go between going down and coming up, px, and still have clicked rather than turned. */
const CLICK_PX = 5;

/**
 * A model in a 3D view of its own floating over the walkthrough, on show over the landing or over the first
 * screen (`on`). Its view builds it where it will be, unseen, and tells it is built; the first time it is
 * to be shown, built and `at` ms after the page came up at the soonest, it is put off the page and drifts
 * in slowly from there, `delay` ms on. It glides out when its screen is left and back when it comes again,
 * and is gone on the screens after the first. A drag turns it, where its view turns by hand.
 */
function Floating({
  entered,
  chapter,
  enter,
  on,
  at = 0,
  delay = 0,
  moves,
  className,
  drift,
  tilt,
  behind = false,
  firstIn,
  turnsOverLanding,
  view,
  revealed,
  ready,
  landing,
}: FloatingState & {
  /** Over the landing, over the first screen, or over both, gliding from the one place to the other. */
  on: 'landing' | 'first' | 'both';
  /** Where it rests over the landing, for one on show over both. */
  landing?: CSSProperties;
  at?: number;
  delay?: number;
  moves: Moves;
  /** Where it is while on show, and how large. */
  className: string;
  /** Its drift's own pace, so that two do not drift as one. */
  drift?: CSSProperties;
  /** Turned clockwise on the page, degrees, about its middle; its view still turns about the model's own axis. */
  tilt?: number;
  /**
   * Under the screen's stage once it is revealed, its videos over it, rather than over everything, the intro's
   * white included until then; the stage lets the pointer through to it.
   */
  behind?: boolean;
  /** How it comes the first time, where not drifting in from off the page. */
  firstIn?: string;
  /** Turned by hand over the landing; by default, where on show over the landing alone. */
  turnsOverLanding?: boolean;
  /** Its view, told whether it has been sent in yet, and to tell once it is built. */
  view: (started: boolean, onBuilt: () => void) => ReactNode;
}) {
  const [built, setBuilt] = useState(false);
  const mountedAt = useRef(0);
  const [sliding, setSliding] = useState(false);
  const down = useRef<{ x: number; y: number } | null>(null);
  const onBuilt = useCallback(() => setBuilt(true), []);
  useEffect(() => {
    mountedAt.current = performance.now();
  }, []);
  const shown = on === 'both' || (on === 'landing' ? !entered : entered);
  // Over the landing, built is when the intro starts, for the two to come in together.
  useEffect(() => {
    if (built && on === 'landing') ready();
  }, [built, on, ready]);
  const [started, setStarted] = useState(false);
  useEffect(() => {
    if (started || !built || !shown) return;
    const remaining = Math.max(0, mountedAt.current + at - performance.now());
    const timer = setTimeout(() => setStarted(true), remaining);
    return () => clearTimeout(timer);
  }, [at, started, built, shown]);
  useEffect(() => {
    if (!started) return;
    // Drawn off the page for a frame, then sent in from there.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setSliding(true));
    });
    return () => cancelAnimationFrame(frame);
  }, [started]);
  // Back in after it went out, it glides, as the words do, rather than drifting in again.
  const [wentOut, setWentOut] = useState(false);
  if (sliding && !shown && !wentOut) setWentOut(true);
  // On show over both, it drifts in over the landing once, then glides between its two places.
  const [leftLanding, setLeftLanding] = useState(false);
  if (on === 'both' && entered && !leftLanding) setLeftLanding(true);
  // Past the screen after the first, let go of: its view costs a frame of its own each time it turns.
  if (chapter > 1) return null;
  const move = !started ? 'building' : !sliding ? 'off' : shown ? 'in' : 'out';
  const place = move === 'in' && on === 'both' && !entered && landing ? landing : moves[move];
  // Turned by hand while on show, over the landing as `turnsOverLanding` says. Otherwise inert, so that what is under
  // it has the pointer.
  const live =
    chapter === 0 && move === 'in' && (entered || (turnsOverLanding ?? on === 'landing'));
  const transition =
    move === 'building' || move === 'off'
      ? 'none'
      : move === 'in' && !wentOut && !leftLanding
        ? (firstIn ?? driftIn(delay))
        : GLIDE;
  return (
    <div
      aria-hidden
      inert={!live || undefined}
      className={cn(
        'fixed origin-top-left mix-blend-multiply',
        // Before the stage in the page, so at the same level it is drawn under it.
        behind && revealed ? 'z-0' : 'z-[65]',
        live ? 'cursor-grab active:cursor-grabbing' : 'pointer-events-none',
        className
      )}
      style={{
        ...place,
        ...(chapter > 0 && { opacity: 0 }),
        transition: chapter > 0 ? 'opacity 0.6s ease-out' : transition,
      }}
      // A drag turns it; a click without one enters, as anywhere else on the landing.
      onPointerDown={(e) => {
        down.current = { x: e.clientX, y: e.clientY };
      }}
      onClick={(e) => {
        const from = down.current;
        if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) < CLICK_PX) enter();
      }}
    >
      <div className="size-full" style={tilt ? { transform: `rotate(${tilt}deg)` } : undefined}>
        <div className={styles.drift} style={drift}>
          {view(started, onBuilt)}
        </div>
      </div>
    </div>
  );
}

/**
 * The pink cortical microcircuit over the landing, tilted 40 degrees across the top left corner: in from out of that
 * corner once its image is in, taller than the screen, and back into it as the first screen is entered.
 */
export function FloatingMicrocircuit(state: FloatingState) {
  const small = useSmallScreen();
  if (small) {
    return (
      <Floating
        {...state}
        on="landing"
        moves={L6_STILL_MOVES}
        firstIn={STILL_IN}
        turnsOverLanding={false}
        // Across the top left corner, as the live one is, its ends running off the two edges.
        className="top-[calc(var(--still)*-0.32)] left-[calc(var(--still)*-0.37)] h-[calc(var(--still)*1.118)] w-(--still) [--still:min(95vw,calc(var(--chapter-h)*0.44))] squat:[--still:calc(var(--chapter-h)*0.9)]"
        view={L6_STILL_PHONE}
      />
    );
  }
  return (
    <Floating
      {...state}
      on="landing"
      moves={L6_MOVES}
      turnsOverLanding={false}
      // A square sized by the height alone; its middle near the top left corner, clear of the landing's words.
      className="top-[-62.5vh] left-[calc(8vw-72.5vh)] h-[145vh] w-[145vh]"
      view={L6_STILL}
    />
  );
}

/**
 * The male fly's whole central nervous system over the landing, as an image, in the bottom right corner: drifting in
 * once it is in, and up and away with the landing as it goes on to the first screen.
 */
export function FloatingMaleCns(state: FloatingState) {
  const small = useSmallScreen();
  if (small) {
    return (
      <Floating
        {...state}
        on="landing"
        moves={CNS_STILL_MOVES}
        firstIn={STILL_IN}
        turnsOverLanding={false}
        // On its side, under the landing's words, in from the right, where its nerve cord's cut end runs off the page.
        tilt={-82}
        className="top-[calc(var(--chapter-h)*0.745-var(--cns)*0.5)] left-[calc(100vw-var(--cns)*0.741)] h-(--cns) w-[calc(var(--cns)*0.722)] [--cns:min(70vw,calc(var(--chapter-h)*0.3))] squat:top-[calc(var(--chapter-h)*0.6-var(--cns)*0.5)] squat:[--cns:calc(var(--chapter-h)*0.5)]"
        view={CNS_STILL_PHONE}
      />
    );
  }
  return (
    <Floating
      {...state}
      on="landing"
      moves={CNS_LANDING_MOVES}
      turnsOverLanding={false}
      // In the bottom right corner, as the old live view's square was.
      className={cn(grid.grid, grid.cns)}
      drift={CNS_DRIFT}
      view={CNS_STILL}
    />
  );
}
