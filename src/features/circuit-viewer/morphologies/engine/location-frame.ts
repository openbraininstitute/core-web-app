import type { Vec3 } from '../types';

/** How much room is left round the framed locations, as a factor on their radius: 18 % of it on every side. */
export const FRAME_PADDING = 1.18;
/**
 * The least radius, in µm, a framing shows, so that one location, or a few close together, do not zoom the view in
 * extremely far: 30 µm each way is a view 60 µm across, about a soma and its first dendrites.
 */
export const MIN_FRAME_RADIUS = 30;
/** Where the markers sit on a section, the least radius is also this many times the thickest section among them. */
export const MIN_FRAME_SECTION_RADII = 8;

export interface LocationFrame {
  /** The middle of the framed locations' box. */
  center: Vec3;
  /** The radius, µm, of the sphere about `center` that the view shows: padded, and kept between the limits. */
  radius: number;
}

export interface LocationFrameOptions {
  padding?: number;
  /** µm; `MIN_FRAME_RADIUS` by default. */
  minRadius?: number;
  /** µm; the whole-cell fit, beyond which the view never zooms out. No upper limit when omitted. */
  maxRadius?: number;
  /** The radius of the thickest section a location is on, µm: the least radius grows with it. */
  sectionRadius?: number;
}

/**
 * The sphere to frame `points` with: about the middle of their box, reaching the box's corners, padded, and no
 * smaller than the least radius (`minRadius`, or `MIN_FRAME_SECTION_RADII` section radii where that is more) nor larger
 * than `maxRadius`. The maximum wins over the minimum, so a cell smaller than the least radius is framed whole.
 * Null without points.
 */
export function locationFrame(
  points: readonly Vec3[],
  {
    padding = FRAME_PADDING,
    minRadius = MIN_FRAME_RADIUS,
    maxRadius,
    sectionRadius = 0,
  }: LocationFrameOptions = {}
): LocationFrame | null {
  if (points.length === 0) return null;
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const point of points) {
    for (let k = 0; k < 3; k++) {
      min[k] = Math.min(min[k], point[k]);
      max[k] = Math.max(max[k], point[k]);
    }
  }
  const center = min.map((v, k) => (v + max[k]) / 2) as Vec3;
  const reach = Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / 2;
  const least = Math.max(minRadius, MIN_FRAME_SECTION_RADII * sectionRadius);
  const radius = Math.max(reach * padding, least);
  return { center, radius: maxRadius === undefined ? radius : Math.min(radius, maxRadius) };
}

/** A smooth start and stop: 0 to 1 over `t` from 0 to 1. */
export function easeInOut(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2;
}
