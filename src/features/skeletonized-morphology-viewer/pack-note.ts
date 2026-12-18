import { match, P } from 'ts-pattern';

import {
  SpinyMorphologyPackNoPackReason,
  type TSpinyMorphologyPackStatus,
} from '@/api/small-scale-simulator/cell-morphology/spiny-morphology-pack';
import { MorphologyPackState } from '@/api/small-scale-simulator/circuit/morphology-pack';

/** Per MB of the source file, on a staging worker building several morphologies at once. */
const SECONDS_PER_MB = 0.22;
/** The download of the source, the queue pick-up and the browser's read of the pack. */
const FIXED_SECONDS = 3;
const SHARE_AT_EXPECTED = 0.9;
const SHARE_MAX = 0.97;

export const LEAVE_HINT = 'You can leave this page. Preparation continues in the background.';

type TBuildingStatus = Extract<
  TSpinyMorphologyPackStatus,
  { state: typeof MorphologyPackState.Building }
>;

export type TPackWait = {
  title: string;
  detail: string | null;
  /** 0 to 1, or null where there is no telling. */
  share: number | null;
};

/** What the panes say where the pack won't be shown; null before Bluenaas answers, while it builds and once it is ready. */
export function packNote(status: TSpinyMorphologyPackStatus | undefined): string | null {
  return match(status)
    .with({ state: MorphologyPackState.Failed }, () => "Couldn't prepare the morphology")
    .with(
      { state: MorphologyPackState.Refused, reason: SpinyMorphologyPackNoPackReason.TooLarge },
      () => 'This morphology is too large to show'
    )
    .with(
      { state: MorphologyPackState.Refused, reason: SpinyMorphologyPackNoPackReason.NoSpines },
      () => 'This morphology has no spines to show'
    )
    .with(
      {
        state: MorphologyPackState.Refused,
        reason: SpinyMorphologyPackNoPackReason.UnsupportedFormat,
      },
      () => "This morphology's file uses a legacy format that is no longer supported"
    )
    .with({ state: MorphologyPackState.Refused }, () => "This morphology's file can't be read")
    .with(
      P.union(
        undefined,
        { state: MorphologyPackState.Ready },
        { state: MorphologyPackState.Building }
      ),
      () => null
    )
    .exhaustive();
}

/** A build a worker has picked up; one still in the queue has a position there. */
export const isPackBuildRunning = (status: TSpinyMorphologyPackStatus | undefined) =>
  status?.state === MorphologyPackState.Building && typeof status.queue_position !== 'number';

export function expectedPackSeconds(sourceBytes: number | null): number | null {
  return sourceBytes ? FIXED_SECONDS + (sourceBytes / 1e6) * SECONDS_PER_MB : null;
}

/** The bar's share: fast at first and 90% at the expected time, then on towards 97% without ever reaching the end. */
export function packShare(elapsedSeconds: number, expectedSeconds: number): number {
  const t = Math.max(0, elapsedSeconds / expectedSeconds);
  if (t <= 1) return SHARE_AT_EXPECTED * (1 - (1 - t) ** 2);
  return SHARE_MAX - (SHARE_MAX - SHARE_AT_EXPECTED) * Math.exp(1 - t);
}

export const roughDuration = (seconds: number) =>
  seconds < 60
    ? `about ${Math.max(10, Math.ceil(seconds / 10) * 10)} s`
    : `about ${Math.ceil(seconds / 60)} min`;

const queued = (position: number) =>
  match(position)
    .with(0, () => 'Queued, starts next')
    .with(1, () => 'Queued behind 1 other morphology')
    .otherwise((n) => `Queued behind ${n} other morphologies`);

/** What the wait for a building pack looks like: its place in the queue, then a bar towards the expected time. */
export function packWait(
  status: TBuildingStatus,
  elapsedSeconds: number | null,
  expectedSeconds: number | null
): TPackWait {
  const title = 'Preparing the 3D morphology';
  if (typeof status.queue_position === 'number')
    return { title, detail: queued(status.queue_position), share: 0 };
  if (elapsedSeconds === null || expectedSeconds === null)
    return { title, detail: null, share: null };
  return {
    title,
    detail:
      elapsedSeconds < expectedSeconds
        ? `${roughDuration(expectedSeconds - elapsedSeconds)} left`
        : 'Almost ready',
    share: packShare(elapsedSeconds, expectedSeconds),
  };
}
