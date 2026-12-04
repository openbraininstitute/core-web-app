/** The first of `stops` past `at`, down (1) or up (-1); null if there is none. */
export function stopFrom(stops: number[], at: number, way: 1 | -1): number | null {
  const ahead = stops.filter((stop) => (way > 0 ? stop > at + 2 : stop < at - 2));
  if (!ahead.length) return null;
  return way > 0 ? Math.min(...ahead) : Math.max(...ahead);
}

/**
 * Going back against a held turn: a swipe, three events or more in a row that travel `REVERSE_SWIPE_PX` between
 * them; or one event that travels `REVERSE_NOTCH_PX`, as a mouse wheel's notch does. Smaller, it is a stray tick as
 * a trackpad gesture ends, which would bounce the page back the way it came.
 */
export const REVERSE_SWIPE_PX = 60;
export const REVERSE_SWIPE_EVENTS = 3;
export const REVERSE_NOTCH_PX = 100;

/** What the wheel has done against a held turn so far: how far, and in how many events in a row. */
export type TReverse = { px: number; events: number };

/**
 * Whether a wheel event against the held turn's way (`heldWay`) is the visitor going back, rather than a stray tick
 * as a trackpad gesture ends. An event the held way starts the count again.
 */
export function reverseOf(
  before: TReverse,
  delta: number,
  heldWay: number
): TReverse & { back: boolean } {
  const way = Math.sign(delta);
  if (!heldWay || !way || way === heldWay) return { px: 0, events: 0, back: false };
  const px = before.px + Math.abs(delta);
  const events = before.events + 1;
  const swipe = events >= REVERSE_SWIPE_EVENTS && px >= REVERSE_SWIPE_PX;
  return { px, events, back: swipe || Math.abs(delta) >= REVERSE_NOTCH_PX };
}

/**
 * A new flick the held way, inside the last one's momentum: momentum only decays, so once it has fallen to
 * `FLICK_DECAYED` of its peak, an event that rises `FLICK_RISE` times over the lowest since, and `FLICK_PX` at least,
 * is the visitor's finger again. A mouse wheel's notches do not decay, so they never count.
 */
export const FLICK_PX = 24;
export const FLICK_RISE = 2.5;
export const FLICK_DECAYED = 0.5;

/** The held way's momentum so far: its largest event, and the smallest since it began to decay. */
export type TFlick = { peak: number; low: number };
export const NO_FLICK: TFlick = { peak: 0, low: Number.POSITIVE_INFINITY };

export function freshFlickOf(
  before: TFlick,
  delta: number,
  heldWay: number
): TFlick & { fresh: boolean } {
  const size = Math.abs(delta);
  if (!heldWay || Math.sign(delta) !== heldWay) return { ...before, fresh: false };
  if (before.low === Number.POSITIVE_INFINITY && size >= before.peak)
    return { peak: size, low: before.low, fresh: false };
  const low = Math.min(before.low, size);
  const fresh = size >= FLICK_PX && size >= low * FLICK_RISE && low <= before.peak * FLICK_DECAYED;
  return fresh ? { ...NO_FLICK, fresh } : { peak: before.peak, low, fresh };
}

export const GLIDE_EASE = [0.65, 0, 0.35, 1] as const;

/** The glide's ease, starting at the speed (px/ms) of the glide it replaces, so a second flick doesn't stop the page first. */
export function glideEaseFrom(
  speed: number,
  distance: number,
  ms: number
): [number, number, number, number] {
  const slope = distance > 0 ? (Math.max(speed, 0) * ms) / distance : 0;
  const x1 = Math.min(GLIDE_EASE[0], 0.9 / slope);
  return [x1, x1 * slope, GLIDE_EASE[2], GLIDE_EASE[3]];
}
