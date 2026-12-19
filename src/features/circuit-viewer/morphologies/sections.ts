/**
 * A morphology location is a section and an offset, the share of the section's length from its start, as SONATA has
 * it and as morphoviewer measured it: along the section's own segments in order, the stem from the soma left out.
 */
import { SectionType } from '../section-type';

import type { TreeSection } from './load/tree';
import type { CircuitMorphologyData, Vec3 } from './types';

/** The length of segment `s` of `segments`, eight floats a segment. */
export const segmentLength = (segments: Float32Array, s: number) =>
  Math.hypot(
    segments[8 * s + 4] - segments[8 * s],
    segments[8 * s + 5] - segments[8 * s + 1],
    segments[8 * s + 6] - segments[8 * s + 2]
  );

/** The float at `at` of `values` as drawn `mix` of the way into the dendrogram, `charted`, where there is one. */
export const morphed = (
  values: Float32Array,
  charted: Float32Array | undefined,
  at: number,
  mix: number
) => (charted && mix > 0 ? values[at] + mix * (charted[at] - values[at]) : values[at]);

/**
 * The section of the data's segment `segment`, and the offset of the point `t` of the way along that segment; null
 * for a segment of no morphology read whole. A point of a stem is at the start of its section.
 */
export function sectionAtSegment(
  data: CircuitMorphologyData,
  segment: number,
  t: number
): { cell: number; section: TreeSection; offset: number } | null {
  const cell = data.segmentCells[segment];
  const tree = data.trees?.morphologies[cell];
  if (!data.trees || !tree) return null;
  const local = segment - data.trees.firstSegments[cell];
  const section = tree.sections[tree.segmentSections[local]];
  if (!section) return null;
  if (local < section.first || section.length <= 0) return { cell, section, offset: 0 };
  let along = t * segmentLength(tree.segments, local);
  for (let s = section.first; s < local; s++) along += segmentLength(tree.segments, s);
  return { cell, section, offset: Math.min(1, along / section.length) };
}

/** The cell's soma section; null where its morphology was not read whole or has no soma. */
export function somaSectionOf(data: CircuitMorphologyData, cell: number): TreeSection | null {
  const tree = data.trees?.morphologies[cell];
  return tree?.sections.find((section) => section.type === SectionType.Soma) ?? null;
}

/**
 * Where `section` of the cell is `offset` of the way along, in the data's frame: on the soma, its centre. Null where
 * there is no such point: a section with no segments of its own other than the soma. With `mix`, where it is drawn
 * that far morphed into the dendrogram: the same share along the same segment.
 */
export function pointAtOffset(
  data: CircuitMorphologyData,
  cell: number,
  section: TreeSection,
  offset: number,
  mix = 0
): Vec3 | null {
  const { segments, somas, trees, chart } = data;
  if (section.type === SectionType.Soma) {
    if (Number.isNaN(somas[4 * cell])) return null;
    return [0, 1, 2].map((k) => morphed(somas, chart?.somas, 4 * cell + k, mix)) as Vec3;
  }
  if (!trees || section.count === 0) return null;
  const first = trees.firstSegments[cell] + section.first;
  const target = Math.min(Math.max(offset, 0), 1) * section.length;
  let walked = 0;
  for (let s = first; s < first + section.count; s++) {
    const length = segmentLength(segments, s);
    const last = s === first + section.count - 1;
    if (walked + length >= target || last) {
      const t = length > 0 ? Math.min(1, (target - walked) / length) : 0;
      return [0, 1, 2].map((k) => {
        const from = morphed(segments, chart?.segments, 8 * s + k, mix);
        return from + t * (morphed(segments, chart?.segments, 8 * s + 4 + k, mix) - from);
      }) as Vec3;
    }
    walked += length;
  }
  return null;
}

/**
 * The radius in µm of `section` at `offset`, as drawn: that of the soma on the soma, else along the section's segments
 * as `pointAtOffset` walks them. Null where there is no such point.
 */
export function radiusAtOffset(
  data: CircuitMorphologyData,
  cell: number,
  section: TreeSection,
  offset: number
): number | null {
  const { segments, somas, trees } = data;
  if (section.type === SectionType.Soma) {
    const radius = somas[4 * cell + 3];
    return Number.isNaN(radius) ? null : radius;
  }
  if (!trees || section.count === 0) return null;
  const first = trees.firstSegments[cell] + section.first;
  const target = Math.min(Math.max(offset, 0), 1) * section.length;
  let walked = 0;
  for (let s = first; s < first + section.count; s++) {
    const length = segmentLength(segments, s);
    const last = s === first + section.count - 1;
    if (walked + length >= target || last) {
      const t = length > 0 ? Math.min(1, (target - walked) / length) : 0;
      return segments[8 * s + 3] + t * (segments[8 * s + 7] - segments[8 * s + 3]);
    }
    walked += length;
  }
  return null;
}

/**
 * The cell's section that SONATA numbers `sonataId`; null where its morphology was not read whole or has none. SONATA
 * numbers the soma 0, which OBI-One may send unnumbered.
 */
export function sectionNumbered(
  data: CircuitMorphologyData,
  cell: number,
  sonataId: number
): TreeSection | null {
  const sections = data.trees?.morphologies[cell]?.sections;
  if (!sections) return null;
  return (
    sonataIndexOf(sections).get(sonataId) ??
    (sonataId === 0 ? sections.find((section) => section.type === SectionType.Soma) : null) ??
    null
  );
}

// Weak, so an index goes with its tree. Markers are placed again on every morph frame, and a
// generated block can hold 20,000 of them on a cell of 8,000 sections: a scan each would not keep up.
const sonataIndexes = new WeakMap<readonly TreeSection[], Map<number, TreeSection>>();

/** A tree's sections by SONATA number, the first one where two share it. */
function sonataIndexOf(sections: readonly TreeSection[]): Map<number, TreeSection> {
  let index = sonataIndexes.get(sections);
  if (!index) {
    index = new Map();
    for (const section of sections) {
      if (section.sonataId !== null && !index.has(section.sonataId)) {
        index.set(section.sonataId, section);
      }
    }
    sonataIndexes.set(sections, index);
  }
  return index;
}
