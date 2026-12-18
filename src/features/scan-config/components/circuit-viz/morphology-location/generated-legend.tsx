'use client';

import { useMemo } from 'react';
import { match } from 'ts-pattern';

import { MorphologyLocationsIcon } from '@/components/icons/MorphologyLocations';
import { morphologyLocationMarkerColor } from '@/features/scan-config/components/color-by/palette';
import { sweepConfigurationCount } from '@/features/scan-config/components/model-preview/morphology-locations-block';

import { ViewerLegend } from '../viewer-legend';

import type { ViewerTheme } from '@/features/scan-config/components/color-by/contrast';
import type {
  ISweepDimension,
  ITaggedLocation,
} from '@/features/scan-config/components/model-preview/morphology-locations-block';

const UNUSED_WARNING = 'Not used by any synapse group';
interface IPlacement {
  isExplicit: boolean;
  placed: number;
  count: number;
}
/** A count from before the edit, or none after a failure, is not the block's current one: `stale` shows a dash. */
function countText({ isExplicit, stale, placed, count }: IPlacement & { stale: boolean }): string {
  return match({ isExplicit, stale, short: placed < count })
    .with({ isExplicit: false, stale: true }, () => '–')
    .with({ short: true }, () => `${placed.toLocaleString()} of ${count.toLocaleString()}`)
    .otherwise(() => count.toLocaleString());
}
function placementWarning({
  isExplicit,
  busy,
  placed,
  count,
}: IPlacement & { busy: boolean }): string | undefined {
  return match({ skip: busy || isExplicit, empty: count === 0, short: placed < count })
    .with({ skip: true }, () => undefined)
    .with({ empty: true }, () => 'These parameters place no locations.')
    .with(
      { short: true },
      () =>
        `${(count - placed).toLocaleString()} sit on sections not drawn, such as the axon while axons are hidden.`
    )
    .otherwise(() => undefined);
}

/**
 * Key for the morphology locations, one row per block with its count: generated blocks, previewed,
 * and explicit blocks, with their stored rows.
 *
 * A block that failed, placed nothing, or has locations the viewer cannot draw keeps its row with
 * a warning, so its missing markers are not mistaken for a block never configured.
 */
export function GeneratedLocationsLegend({
  entries,
  explicit,
  locations,
  drawn,
  errors,
  pending,
  openEntry,
  backgroundColor,
  hidden,
  onToggle,
  onFocus,
  onOpen,
  focusable,
  theme,
  groupCounts,
  sweeps,
}: {
  /** The blocks listed, generated and explicit, in config order. */
  entries: readonly string[];
  /** Entries that store their locations. Never previewed, so an empty one is not a failure. */
  explicit?: ReadonlySet<string>;
  locations: readonly ITaggedLocation[];
  /** How many of a block's locations the viewer places, by entry; omit while it cannot tell. */
  drawn?: ReadonlyMap<string, number>;
  /** Why a block could not be previewed, by entry. */
  errors?: ReadonlyMap<string, string>;
  /** Blocks whose preview is on its way. */
  pending?: ReadonlySet<string>;
  /** The block open in the form, whose markers keep their full colour. */
  openEntry?: string;
  /** Canvas background, which the other blocks' markers recede towards. */
  backgroundColor: string;
  /** Blocks whose locations are hidden. */
  hidden?: ReadonlySet<string>;
  onToggle?: (entry: string) => void;
  /** Adds a button to each row that frames its markers in the view. */
  onFocus?: (entry: string) => void;
  /** Makes each row's name open its block in the form, without framing it. */
  onOpen?: (entry: string) => void;
  /** The blocks with markers in the view, which the focus button can frame; omit to leave it to the counts. */
  focusable?: ReadonlySet<string>;
  theme?: ViewerTheme | null;
  /**
   * How many synapse groups reference each block. Pass only in forms with synapse groups: it adds
   * a usage hint to each row, and a warning when a block is used by none.
   */
  groupCounts?: ReadonlyMap<string, number>;
  /** Swept fields of each generated block, as the preview request holds them; a block with any gets the sweep indicator. */
  sweeps?: ReadonlyMap<string, readonly ISweepDimension[]>;
}) {
  const rows = useMemo(() => {
    const counts = new Map<string, number>();
    for (const { entry } of locations) counts.set(entry, (counts.get(entry) ?? 0) + 1);
    return entries.map((entry) => {
      const count = counts.get(entry) ?? 0;
      const isExplicit = explicit?.has(entry) ?? false;
      // Not told for explicit rows: whether they sit on a drawn section is not counted.
      const placed = isExplicit ? count : (drawn?.get(entry) ?? count);
      const busy = pending?.has(entry) ?? false;
      const used = groupCounts?.get(entry) ?? 0;
      const unused = groupCounts !== undefined && used === 0;
      const sweep = sweeps?.get(entry);
      const baseCount = countText({
        isExplicit,
        stale: busy || !!errors?.has(entry),
        placed,
        count,
      });
      const baseWarning =
        errors?.get(entry) ?? placementWarning({ isExplicit, busy, placed, count });
      return {
        key: entry,
        label: entry,
        color: morphologyLocationMarkerColor(entry, openEntry, backgroundColor),
        // The usage hint rides on the count, so it stays beside the label.
        detail:
          groupCounts !== undefined && used > 0
            ? `${baseCount} · ${used} ${used === 1 ? 'group' : 'groups'}`
            : baseCount,
        // A failure or empty preview comes first; "not used" joins it rather than hiding behind it.
        warning: unused
          ? baseWarning
            ? `${baseWarning} ${UNUSED_WARNING}`
            : UNUSED_WARNING
          : baseWarning,
        sweep:
          sweep && sweep.length > 0
            ? {
                count: sweepConfigurationCount(sweep),
                lines: sweep.map(({ label, values, selected }) => ({ label, values, selected })),
              }
            : undefined,
        focusDisabled: (focusable !== undefined && !focusable.has(entry)) || placed === 0,
      };
    });
  }, [
    entries,
    explicit,
    locations,
    drawn,
    errors,
    pending,
    openEntry,
    backgroundColor,
    groupCounts,
    sweeps,
    focusable,
  ]);

  return (
    <ViewerLegend
      title="Morphology locations"
      icon={<MorphologyLocationsIcon />}
      noun="locations"
      entries={rows}
      hidden={hidden}
      onToggle={onToggle}
      onFocus={onFocus}
      onOpen={onOpen}
      theme={theme}
    />
  );
}
