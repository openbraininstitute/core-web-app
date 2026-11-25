'use client';

import { useMemo } from 'react';

import { MorphologyLocationsIcon } from '@/components/icons/MorphologyLocations';
import { morphologyLocationMarkerColor } from '@/features/scan-config/components/color-by/palette';

import { ViewerLegend } from '../viewer-legend';

import type { ViewerTheme } from '@/features/scan-config/components/color-by/contrast';
import type { ITaggedLocation } from '@/features/scan-config/components/model-preview/morphology-locations-block';

const UNUSED_WARNING = 'Not used by any synapse group';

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
  /** The blocks with markers in the view, which the focus button can frame; omit to leave it to the counts. */
  focusable?: ReadonlySet<string>;
  theme?: ViewerTheme | null;
  /**
   * How many synapse groups reference each block. Pass only in forms with synapse groups: it adds
   * a usage hint to each row, and a warning when a block is used by none.
   */
  groupCounts?: ReadonlyMap<string, number>;
  /** Previewed values of each block's swept fields, e.g. `locations 100 · clusters 5`. */
  sweeps?: ReadonlyMap<string, string>;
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
      const baseCount =
        placed < count
          ? `${placed.toLocaleString()} of ${count.toLocaleString()}`
          : count.toLocaleString();
      const baseWarning =
        errors?.get(entry) ??
        (busy || isExplicit
          ? undefined
          : count === 0
            ? 'These parameters place no locations.'
            : placed < count
              ? `${(count - placed).toLocaleString()} sit on sections not drawn, such as the axon while axons are hidden.`
              : undefined);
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
        note: sweep,
        noteTitle: sweep,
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
      theme={theme}
    />
  );
}
