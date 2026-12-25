import chroma from 'chroma-js';
import { match } from 'ts-pattern';

import {
  CALM,
  CHILDREN_COVERAGE,
  EMPTY_MESH_BYTES,
  Hemisphere,
  RegionMetric,
  SCALE_COLORS,
} from '@/features/brain-atlas-viewer/constants';

import type { IBrainRegionHierarchy } from '@/api/entitycore/types/entities/brain-region';
import type {
  IBrainPart,
  IColorScale,
  IPartBudget,
  IRegionEntry,
  IRegionMeasure,
  IRegionNode,
  IRegionValues,
  THemisphere,
  TRegionMetric,
  TVec3,
} from '@/features/brain-atlas-viewer/types';

const RADIUS_COLUMNS = 48;
const RADIUS_ROWS = 24;
const OUTER_FROM = 0.74;
const DEEP_BELOW = 0.62;

export function toRegionNode(region: IBrainRegionHierarchy): IRegionNode {
  return {
    id: region.id,
    name: region.name,
    acronym: region.acronym,
    annotation: region.annotation_value,
    color: `#${region.color_hex_triplet}`,
    children: region.children.map(toRegionNode),
  };
}

export function findRegion(root: IRegionNode, id: string): IRegionNode | null {
  const pending = [root];
  for (let node = pending.pop(); node; node = pending.pop()) {
    if (node.id === id) return node;
    pending.push(...node.children);
  }
  return null;
}

export function idsWithin(region: IRegionNode): Set<string> {
  const ids = new Set<string>();
  const pending = [region];
  for (let node = pending.pop(); node; node = pending.pop()) {
    ids.add(node.id);
    pending.push(...node.children);
  }
  return ids;
}

export function standIns(
  root: IRegionNode,
  regionId: string,
  known: ReadonlySet<string>
): IBrainPart[] {
  const toPart = ({ id, name, color }: IRegionNode) => ({ id, name, color });
  const inside = (node: IRegionNode): IBrainPart[] =>
    known.has(node.id) ? [toPart(node)] : node.children.flatMap(inside);
  const pending: { node: IRegionNode; around: IRegionNode | null }[] = [
    { node: root, around: null },
  ];
  for (let next = pending.pop(); next; next = pending.pop()) {
    const { node, around } = next;
    if (node.id === regionId) {
      const parts = inside(node);
      return parts.length > 0 || !around ? parts : [toPart(around)];
    }
    const closest = known.has(node.id) ? node : around;
    pending.push(...node.children.map((child) => ({ node: child, around: closest })));
  }
  return [];
}

export function colorsByAcronym(root: IRegionNode): Record<string, string> {
  const colors: Record<string, string> = {};
  const pending = [root];
  for (let node = pending.pop(); node; node = pending.pop()) {
    colors[node.acronym] = node.color;
    pending.push(...node.children);
  }
  return colors;
}

export function chooseParts(
  region: IRegionNode,
  measures: ReadonlyMap<string, IRegionMeasure>,
  budget: IPartBudget
): IBrainPart[] {
  const bytesOf = (node: IRegionNode) => {
    const bytes = measures.get(node.id)?.bytes ?? 0;
    return bytes > EMPTY_MESH_BYTES ? bytes : 0;
  };
  const drawnChildren = (node: IRegionNode) => node.children.filter((child) => bytesOf(child) > 0);
  const sum = (nodes: IRegionNode[]) => nodes.reduce((total, node) => total + bytesOf(node), 0);

  const colors = new Map<IRegionNode, Set<string>>();
  const colorsUnder = (node: IRegionNode): Set<string> => {
    const known = colors.get(node);
    if (known) return known;
    const found = new Set([
      node.color,
      ...drawnChildren(node).flatMap((child) => [...colorsUnder(child)]),
    ]);
    colors.set(node, found);
    return found;
  };

  const volumeOf = (node: IRegionNode): number =>
    node.children.reduce(
      (total, child) => total + volumeOf(child),
      measures.get(node.id)?.volume ?? 0
    );
  const sizeOf = volumeOf(region) > 0 ? volumeOf : bytesOf;

  let parts = bytesOf(region) > 0 ? [region] : drawnChildren(region);
  const pending = parts.map((node) => ({ node, size: sizeOf(node) }));
  while (pending.length > 0) {
    pending.sort((a, b) => a.size - b.size);
    const opening = pending.pop()?.node;
    if (!opening) break;
    const children = drawnChildren(opening);
    const opened = parts.flatMap((part) => (part === opening ? children : [part]));
    const isTelling = opening === region || colorsUnder(opening).size > 1;
    if (
      isTelling &&
      children.length > 0 &&
      sum(children) >= CHILDREN_COVERAGE * bytesOf(opening) &&
      opened.length <= budget.parts &&
      sum(opened) <= budget.bytes
    ) {
      parts = opened;
      pending.push(...children.map((node) => ({ node, size: sizeOf(node) })));
    }
  }
  return sum(parts) <= budget.bytes
    ? parts.map(({ id, name, color }) => ({ id, name, color }))
    : [];
}

function radiusCell(x: number, y: number, z: number, radius: number) {
  const column = Math.floor(((Math.atan2(z, x) + Math.PI) / (2 * Math.PI)) * RADIUS_COLUMNS);
  const row = Math.floor(
    (Math.acos(Math.min(1, Math.max(-1, y / radius))) / Math.PI) * RADIUS_ROWS
  );
  return (
    Math.min(row, RADIUS_ROWS - 1) * RADIUS_COLUMNS +
    Math.min(Math.max(column, 0), RADIUS_COLUMNS - 1)
  );
}

export function radiusMap(positions: Float32Array): Float32Array {
  const map = new Float32Array(RADIUS_COLUMNS * RADIUS_ROWS);
  for (let i = 0; i + 2 < positions.length; i += 3) {
    const [x, y, z] = [positions[i], positions[i + 1], positions[i + 2]];
    const radius = Math.hypot(x, y, z);
    if (radius === 0) continue;
    const cell = radiusCell(x, y, z, radius);
    if (radius > map[cell]) map[cell] = radius;
  }
  return map;
}

export function outerness(positions: Float32Array, map: Float32Array): number {
  const step = 3 * Math.max(1, Math.floor(positions.length / 3 / 400));
  let sum = 0;
  let count = 0;
  for (let i = 0; i + 2 < positions.length; i += step) {
    const [x, y, z] = [positions[i], positions[i + 1], positions[i + 2]];
    const radius = Math.hypot(x, y, z);
    const reach = radius > 0 ? map[radiusCell(x, y, z, radius)] : 0;
    if (reach === 0) continue;
    sum += Math.min(1, radius / reach);
    count += 1;
  }
  return count > 0 ? sum / count : 0;
}

export function chooseHemisphere(outernesses: number[], hasCells: boolean): THemisphere {
  if (outernesses.length === 0) return Hemisphere.Closed;
  if (hasCells) return Hemisphere.All;
  const hidesDeepParts =
    outernesses.some((value) => value >= OUTER_FROM) &&
    outernesses.some((value) => value < DEEP_BELOW);
  return hidesDeepParts ? Hemisphere.Outer : Hemisphere.Closed;
}

export function isOuter(value: number): boolean {
  return value >= OUTER_FROM;
}

export const vectorOf = (at: (axis: number) => number): TVec3 => [at(0), at(1), at(2)];

export function cross(a: TVec3, b: TVec3): TVec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

export function listRegions(
  root: IRegionNode,
  measures?: ReadonlyMap<string, IRegionMeasure>
): IRegionEntry[] {
  const entries: IRegionEntry[] = [];
  const visit = (node: IRegionNode, parent: IRegionNode | null, depth: number): boolean => {
    const entry: IRegionEntry = {
      id: node.id,
      name: node.name,
      acronym: node.acronym,
      color: node.color,
      depth,
      parent: parent?.name ?? null,
      hasShape: !measures || (measures.get(node.id)?.bytes ?? 0) > EMPTY_MESH_BYTES,
    };
    entries.push(entry);
    for (const child of node.children) {
      const childHasShape = visit(child, node, depth + 1);
      entry.hasShape = entry.hasShape || childHasShape;
    }
    return entry.hasShape;
  };
  visit(root, null, 0);
  return entries;
}

export function ancestorsOf(root: IRegionNode, id: string): IRegionNode[] {
  if (root.id === id) return [];
  for (const child of root.children) {
    if (child.id === id) return [root];
    const path = ancestorsOf(child, id);
    if (path.length > 0) return [root, ...path];
  }
  return [];
}

function mistakesToStart(typed: string, word: string): number {
  let row = Array.from({ length: word.length + 1 }, (_, i) => i);
  for (let i = 1; i <= typed.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= word.length; j += 1) {
      const swap = row[j - 1] + (typed[i - 1] === word[j - 1] ? 0 : 1);
      next.push(Math.min(row[j] + 1, next[j - 1] + 1, swap));
    }
    row = next;
  }
  return Math.min(...row);
}

const wordsOf = (text: string) => text.split(/[^\p{L}\p{N}]+/u).filter(Boolean);

function searchScore({ name, acronym }: IRegionEntry, query: string, words: string[]): number {
  const title = name.toLowerCase();
  const short = acronym.toLowerCase();
  if (short === query || title === query) return 100;
  if (title.startsWith(query)) return 80;
  if (short.startsWith(query)) return 70;
  const titleWords = wordsOf(title);
  if (words.every((word) => titleWords.some((one) => one.startsWith(word)))) return 60;
  if (title.includes(query)) return 40;
  const slack = (word: string) => Math.floor(word.length / 4);
  const isClose = (word: string) =>
    titleWords.some((one) => mistakesToStart(word, one) <= slack(word));
  return words.every((word) => slack(word) > 0 && isClose(word)) ? 20 : 0;
}

export function searchRegions(entries: IRegionEntry[], text: string, most: number): IRegionEntry[] {
  const query = text.trim().toLowerCase();
  const words = wordsOf(query);
  if (words.length === 0) return [];
  return entries
    .map((entry) => ({ entry, score: searchScore(entry, query, words) }))
    .filter(({ score }) => score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        Number(b.entry.hasShape) - Number(a.entry.hasShape) ||
        a.entry.name.length - b.entry.name.length ||
        a.entry.depth - b.entry.depth
    )
    .slice(0, most)
    .map(({ entry }) => entry);
}

function addUp(root: IRegionNode, ownValue: (id: string) => number): Map<string, number> {
  const sums = new Map<string, number>();
  const visit = (node: IRegionNode): number => {
    const sum = node.children.reduce((total, child) => total + visit(child), ownValue(node.id));
    if (sum > 0) sums.set(node.id, sum);
    return sum;
  };
  visit(root);
  return sums;
}

export function regionValues(
  root: IRegionNode,
  volumes: ReadonlyMap<string, number>,
  densities: ReadonlyMap<string, number> = new Map()
): IRegionValues {
  const volumeOf = (id: string) => volumes.get(id) ?? 0;
  const summed = addUp(root, volumeOf);
  const whole = summed.get(root.id) ?? 0;
  const counted = addUp(root, (id) => (densities.has(id) ? volumeOf(id) : 0));
  const neurons = addUp(root, (id) => (densities.get(id) ?? 0) * volumeOf(id) * 1e-9);
  return {
    shares: new Map([...summed].map(([id, volume]) => [id, volume / whole])),
    neurons,
    densities: new Map(
      [...neurons].flatMap(([id, count]) => {
        const volume = counted.get(id) ?? 0;
        return volume > 0 ? [[id, count / (volume * 1e-9)] as const] : [];
      })
    ),
  };
}

function mixHex(a: string, b: string, t: number): string {
  const channel = (hex: string, i: number) => Number.parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16);
  return `#${[0, 1, 2]
    .map((i) => Math.round(channel(a, i) + (channel(b, i) - channel(a, i)) * t))
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('')}`;
}

export function scaleColor(t: number): string {
  const at = Math.min(1, Math.max(0, t)) * (SCALE_COLORS.length - 1);
  const from = Math.min(SCALE_COLORS.length - 2, Math.floor(at));
  return mixHex(SCALE_COLORS[from], SCALE_COLORS[from + 1], at - from);
}

export function colorScale(
  values: ReadonlyMap<string, number>,
  isLog: boolean
): IColorScale | null {
  const sorted = [...values.values()].filter((value) => value > 0).sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  const at = (share: number) => sorted[Math.round(share * (sorted.length - 1))];
  const [low, high] = [at(0.05), at(0.95)];
  const place = (value: number) => (isLog ? Math.log(value) : value);
  const span = place(high) - place(low) || 1;
  return {
    low,
    high,
    colors: new Map(
      [...values]
        .filter(([, value]) => value > 0)
        .map(([id, value]) => [id, scaleColor((place(value) - place(low)) / span)])
    ),
  };
}

const DARK_BELOW = 0.25;
const SHARE = new Intl.NumberFormat('en-US', { style: 'percent', maximumSignificantDigits: 2 });
const AMOUNT = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 3 });

export function formatRegionValue(metric: TRegionMetric, value: number): string {
  return match(metric)
    .with(RegionMetric.Volume, () => SHARE.format(value))
    .with(RegionMetric.Density, () => `${AMOUNT.format(value)} per mm³`)
    .otherwise(() => String(value));
}

export function calmColor(color: string): string {
  if (!chroma.valid(color)) return color;
  const [hue, saturation, lightness] = chroma(color).hsl();
  if (Number.isNaN(hue)) return color;
  return chroma
    .hsl(
      CALM.hue + (hue / 360) * CALM.span,
      CALM.saturation * Math.min(1, saturation / CALM.pale),
      CALM.darkest +
        CALM.lightness * lightness +
        CALM.contrast * Math.sin((hue / 180) * 2 * Math.PI)
    )
    .hex();
}

export function areDark(pixels: ArrayLike<number>): boolean {
  const sums = [0, 0, 0];
  for (let i = 0; i < pixels.length; i += 1) {
    if (i % 4 < 3) sums[i % 4] += pixels[i];
  }
  const count = Math.max(1, pixels.length / 4);
  return chroma.rgb(sums[0] / count, sums[1] / count, sums[2] / count).luminance() < DARK_BELOW;
}

export function recolor(node: IRegionNode, toColor: (color: string) => string): IRegionNode {
  return {
    ...node,
    color: toColor(node.color),
    children: node.children.map((child) => recolor(child, toColor)),
  };
}
