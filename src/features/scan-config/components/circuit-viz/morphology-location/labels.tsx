import { sectionTypeLabel } from '../section-type-label';

import type { LocationLabel } from './use-location-selection';

/**
 * With more tags than this on view, each is one short line, so that they stay readable. With this many or fewer, each
 * has a second line of detail.
 */
export const MAX_DETAILED_LABELS = 12;

/** A tag's text: always a title, and a line of detail while few tags are shown. */
export interface LabelText {
  title: string;
  detail?: string;
}

/** `Basal` for a basal dendrite and so on: the tag's room is short. */
function shortType(type: LocationLabel['marker']['sectionType']): string {
  return sectionTypeLabel(type)?.replace(/ dendrite$/i, '') ?? 'Section';
}

/**
 * The text of a tag. The title is the block's name and the row's number from 1, as `basal_strategy #3`; where
 * several blocks are tagged the compact title keeps the name too, and where one is, only `#3`. With `detailed`, a second
 * line gives the section as `Basal[12] @ 0.43` (type, SONATA section id, offset), led by `node 7` for a per-neuron row.
 */
export function labelText(
  { marker, entry, index }: Pick<LocationLabel, 'marker' | 'entry' | 'index'>,
  { named, detailed }: { named: boolean; detailed: boolean }
): LabelText {
  const row = `#${index + 1}`;
  const node = marker.nodeId === undefined ? '' : `node ${marker.nodeId}`;
  if (!detailed)
    return { title: named ? `${entry} ${row}` : [node, row].filter(Boolean).join(' · ') };
  const section = `${shortType(marker.sectionType)}[${marker.sonataSectionId ?? '—'}]`;
  const offset = marker.offset === undefined ? '' : ` @ ${marker.offset.toFixed(2)}`;
  return {
    title: `${entry} ${row}`,
    detail: `${node && `${node} · `}${section}${offset}`,
  };
}

/**
 * Persistent tags pinned to the locations in view. Each shows its block and row, with a dot in the colour of its
 * marker, and, while there are few tags, the section and offset (`labelText`).
 *
 * Unlike the hover popover, these show the whole selection at once. Positions arrive on every
 * repaint, so tags follow their points as the camera orbits. `labels` are already picked for room
 * (`selectLabels`), and `more` is how many in view went without one.
 */
export function MorphologyLocationLabels({
  labels,
  more = 0,
}: {
  labels: LocationLabel[];
  more?: number;
}) {
  if (labels.length === 0) return null;
  const named = new Set(labels.map(({ entry }) => entry)).size > 1;
  const detailed = labels.length <= MAX_DETAILED_LABELS;
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      {labels.map((label) => {
        const { marker, entry, index, screen, color } = label;
        const { title, detail } = labelText(label, { named, detailed });
        return (
          <span
            key={`${entry}\0${marker.nodeId ?? ''}\0${index}`}
            className="absolute flex -translate-y-1/2 translate-x-2 items-start gap-1.5 whitespace-nowrap rounded bg-neutral-8/80 px-1.5 py-0.5 text-[10px] font-medium leading-tight text-white tabular-nums"
            style={{ left: `${screen.x * 100}%`, top: `${screen.y * 100}%` }}
          >
            {color && (
              <span
                className="mt-[3px] size-1.5 shrink-0 rounded-full ring-1 ring-white/40"
                style={{ backgroundColor: color }}
              />
            )}
            <span className="flex flex-col">
              <span>{title}</span>
              {detail && <span className="font-normal text-neutral-3">{detail}</span>}
            </span>
          </span>
        );
      })}
      {more > 0 && (
        <span className="absolute bottom-2 left-2 rounded bg-neutral-8/80 px-1.5 py-0.5 text-[10px] font-medium text-white tabular-nums">
          +{more} more
        </span>
      )}
    </div>
  );
}
