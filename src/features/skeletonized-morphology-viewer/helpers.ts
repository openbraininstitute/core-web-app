import { sortBy } from 'es-toolkit';
import { match } from 'ts-pattern';

import {
  SWC_APICAL,
  SWC_AXON,
  SWC_BASAL,
} from '@/features/entities/cell-morphology/morpho-viewer/engine/swc';
import {
  DARK_PALETTE,
  LIGHT_PALETTE,
} from '@/features/entities/cell-morphology/morpho-viewer/palettes';
import { formatNumber } from '@/utils/format';

import { tableColumn } from './pack/format';

import type { Palette } from '@/features/entities/cell-morphology/morpho-viewer/engine/colors';
import type {
  IArbor,
  TAnalysis,
  TColourBy,
  TMeasureColumn,
  TMeasures,
  TPainted,
  TPalette,
  TPalettes,
  TSelection,
  TSpineCounts,
  TSpineTable,
  TStatisticsRow,
  TStepOption,
  TVisibility,
} from './types';

export const NEURITE_LABELS: Record<number, string> = {
  [SWC_AXON]: 'Axon',
  [SWC_BASAL]: 'Basal dendrite',
  [SWC_APICAL]: 'Apical dendrite',
};
const neuriteLabel = (type: number) => NEURITE_LABELS[type] ?? 'Other neurite';
export const OTHER_NEURITE = '#8f98a8';
/** One of the EM viewer's `MESH_COLORS`. */
export const SPINY_MESH_COLOR = 'warm-grey';
/** The selected section, on any neurite or arbor colour. */
export const SECTION_HIGHLIGHT = '#ffd400';
export const DotKind = { Centre: 'centre', Surface: 'surface' } as const;
/** The dots at each spine's centre and surface positions. */
export const DOT_COLORS = { [DotKind.Centre]: '#ffffff', [DotKind.Surface]: '#ffc400' } as const;
/** One colour per arbor, in the arbor list's order. */
export const ARBOR_COLORS = [
  '#3f77c9',
  '#e8842c',
  '#46a758',
  '#c9a227',
  '#12a594',
  '#e5484d',
  '#d6679a',
  '#8e6b4e',
  '#7a8496',
  '#8e4ec6',
  '#4fb3d9',
  '#a9cc55',
  '#b3452f',
  '#a894e0',
  '#2e7d64',
  '#f0a08c',
  '#a3307a',
  '#6f7a2f',
  '#8fd0b4',
  '#5b57b8',
];
const SPINE_TYPE_COLORS: Record<string, string> = {
  mushroom: '#a552b7',
  thin: '#34a88d',
  stubby: '#d0792a',
  filopodium: '#c81e48',
  branched: '#2f6fdb',
  irregular: '#8b93a3',
  undefined: '#b5b9c2',
};
export const OTHER_SPINE_TYPE = '#8b93a3';

/** Whether a new selection flies the camera to it. */
export const CameraMove = { Fly: 'fly', Stay: 'stay' } as const;

export const HitKind = { Spine: 'spine', Section: 'section', Soma: 'soma' } as const;

export const LoadState = { Loading: 'loading', Ready: 'ready', Failed: 'failed' } as const;

export const MorphologyMode = { Tube: 'tube', Line: 'line', Off: 'off' } as const;

export const InnerKind = { Plain: 'plain', Spine: 'spine', Section: 'section' } as const;

export const PaintedKind = {
  Soma: 'soma',
  Neurite: 'neurite',
  Arbor: 'arbor',
  SpineType: 'spine-type',
} as const;

export const ColourBy = {
  Type: 'type',
  Arbor: 'arbor',
  SpineType: 'spine-type',
} as const;

export const ChartKind = {
  Arbors: 'arbors',
  Sholl: 'sholl',
  SpineTypes: 'spine-types',
  SpineLength: 'spine-length',
} as const;

const defaultPalette = (colors: Palette): TPalette => ({
  soma: colors.soma,
  neurites: {
    [SWC_AXON]: colors.axon,
    [SWC_BASAL]: colors.basalDendrite,
    [SWC_APICAL]: colors.apicalDendrite,
  },
  arbors: {},
  spineTypes: SPINE_TYPE_COLORS,
});

/** The morphology viewer's colours of the soma and the neurites, and this viewer's own. */
export const DEFAULT_PALETTES: TPalettes = {
  light: defaultPalette(LIGHT_PALETTE),
  dark: defaultPalette(DARK_PALETTE),
};

/** `palettes` with a colour picked: the soma's and the neurites' for one background, the others' for both. */
export function withColour(
  palettes: TPalettes,
  dark: boolean,
  painted: TPainted,
  colour: string
): TPalettes {
  const side = dark ? 'dark' : 'light';
  const onSide = (change: (p: TPalette) => TPalette) => ({
    ...palettes,
    [side]: change(palettes[side]),
  });
  const onBoth = (change: (p: TPalette) => TPalette) => ({
    light: change(palettes.light),
    dark: change(palettes.dark),
  });
  return match(painted)
    .with({ kind: PaintedKind.Soma }, () => onSide((p) => ({ ...p, soma: colour })))
    .with({ kind: PaintedKind.Neurite }, ({ type }) =>
      onSide((p) => ({ ...p, neurites: { ...p.neurites, [type]: colour } }))
    )
    .with({ kind: PaintedKind.Arbor }, ({ index }) =>
      onBoth((p) => ({ ...p, arbors: { ...p.arbors, [index]: colour } }))
    )
    .with({ kind: PaintedKind.SpineType }, ({ name }) =>
      onBoth((p) => ({ ...p, spineTypes: { ...p.spineTypes, [name]: colour } }))
    )
    .exhaustive();
}

/** The arbor's colour under `colourBy`; grey where the neurites go grey, by spine type. */
export function arborColour(
  arbor: Pick<IArbor, 'index' | 'type'>,
  colourBy: TColourBy,
  palette: Pick<TPalette, 'neurites' | 'arbors'>
): string {
  return match(colourBy)
    .with(ColourBy.Type, () => palette.neurites[arbor.type] ?? OTHER_NEURITE)
    .with(
      ColourBy.Arbor,
      () => palette.arbors[arbor.index] ?? ARBOR_COLORS[arbor.index % ARBOR_COLORS.length]
    )
    .with(ColourBy.SpineType, () => OTHER_NEURITE)
    .exhaustive();
}

export const formatInt = (v: number) => formatNumber(Math.round(v));
const fixedFormats = new Map<number, Intl.NumberFormat>();
export function formatFixed(v: number, digits: number): string {
  if (!Number.isFinite(v)) return '–';
  let format = fixedFormats.get(digits);
  if (!format) {
    format = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
    fixedFormats.set(digits, format);
  }
  return format.format(v);
}

/** The measures of an arbor and of the neuron, in the order the grid and the selection show them. */
export const MEASURES: TMeasureColumn[] = [
  { key: 'length', label: 'Length', unit: 'µm', show: (m) => formatFixed(m.length, 1) },
  { key: 'sections', label: 'Sections', unit: '', show: (m) => formatInt(m.sections) },
  {
    key: 'branchPoints',
    label: 'Branch points',
    unit: '',
    show: (m) => formatInt(m.branchPoints),
  },
  { key: 'terminals', label: 'Terminals', unit: '', show: (m) => formatInt(m.terminals) },
  { key: 'maxOrder', label: 'Max order', unit: '', show: (m) => String(m.maxOrder) },
  { key: 'maxPath', label: 'Max path', unit: 'µm', show: (m) => formatFixed(m.maxPath, 1) },
  { key: 'maxRadial', label: 'Max radial', unit: 'µm', show: (m) => formatFixed(m.maxRadial, 1) },
  {
    key: 'meanDiameter',
    label: 'Mean diameter',
    unit: 'µm',
    show: (m) => formatFixed(m.meanDiameter, 2),
  },
  { key: 'surface', label: 'Surface', unit: 'µm²', show: (m) => formatFixed(m.surface, 1) },
  { key: 'volume', label: 'Volume', unit: 'µm³', show: (m) => formatFixed(m.volume, 1) },
  { key: 'spines', label: 'Spines', unit: '', show: (m) => formatInt(m.spines) },
  { key: 'density', label: 'Spines / µm', unit: '', show: (m) => formatFixed(m.density, 3) },
];

export const spineTypeColour = (type: string, palette: Pick<TPalette, 'spineTypes'>) =>
  palette.spineTypes[type] ?? OTHER_SPINE_TYPE;

/** The spine types present in `m`, most first. */
export function spineTypeCounts(
  typeNames: string[],
  m: Pick<TMeasures, 'spineTypes'>,
  palette: Pick<TPalette, 'spineTypes'>
): { type: number; name: string; count: number; colour: string }[] {
  return typeNames
    .map((name, type) => ({
      type,
      name,
      count: m.spineTypes[type] ?? 0,
      colour: spineTypeColour(name, palette),
    }))
    .filter((e) => e.count > 0)
    .sort((a, b) => b.count - a.count);
}

const measured = (label: string, value: number, digits: number, unit = 'µm'): TStatisticsRow => ({
  label,
  value: formatFixed(value, digits),
  unit: Number.isFinite(value) ? unit : undefined,
});

const measureRows = (m: TMeasures): TStatisticsRow[] =>
  MEASURES.filter(({ key }) => key !== 'spines' && key !== 'density').map(
    ({ label, unit, show }) => ({ label, value: show(m), unit })
  );

export function neuronRows({ arbors, totals, soma }: TAnalysis): TStatisticsRow[] {
  const counts = new Map<string, number>();
  for (const { type } of arbors) {
    const label = neuriteLabel(type);
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return [
    ...[...counts].map(([label, n]) => ({ label: `${label}s`, value: formatInt(n) })),
    ...measureRows(totals),
    measured('Soma radius', soma.radius, 2),
    { label: 'Soma centre', value: soma.centre.map((v) => formatFixed(v, 1)).join(', ') },
  ];
}

export function arborRows({ totals }: TAnalysis, arbor: IArbor): TStatisticsRow[] {
  const share = totals.length > 0 ? (arbor.length / totals.length) * 100 : 0;
  const [length, ...rest] = measureRows(arbor);
  return [
    { label: 'Type', value: neuriteLabel(arbor.type) },
    length,
    { label: 'Of the neuron', value: formatFixed(share, 1), unit: '%' },
    ...rest,
  ];
}

function sectionDensity({ length, spines }: TAnalysis['rows'], section: number): number {
  return length[section] > 0 ? spines[section] / length[section] : 0;
}

export function sectionRows({ rows }: TAnalysis, section: number): TStatisticsRow[] {
  return [
    measured('Length', rows.length[section], 1),
    { label: 'Branch order', value: String(rows.order[section]) },
    measured('Mean diameter', rows.meanDiameter[section], 2),
    measured('Path to soma', rows.pathStart[section], 1),
    { label: 'Points', value: formatInt(rows.end[section] - rows.first[section]) },
    { label: 'Spines', value: formatInt(rows.spines[section]) },
    { label: 'Spines / µm', value: formatFixed(sectionDensity(rows, section), 3) },
  ];
}

export function spineRows(
  { index, table, analysis }: TSpineTable,
  spine: number
): TStatisticsRow[] {
  const field = (name: string) => tableColumn(index, table, name)(spine);
  const [x, y, z] = analysis.soma.centre;
  const straight = Math.hypot(field('x') - x, field('y') - y, field('z') - z);
  return [
    measured('Length', field('length'), 2),
    measured('Head length', field('headLength'), 2),
    measured('Neck length', field('neckLength'), 2),
    measured('Surface area', field('area'), 3, 'µm²'),
    measured('Path to soma', field('pathToSoma'), 1),
    measured('Straight to soma', straight, 1),
  ];
}

function spinesOf({ spineRow }: TAnalysis, section: number): number[] {
  const spines: number[] = [];
  spineRow.forEach((row, spine) => {
    if (row === section) spines.push(spine);
  });
  return spines;
}

export function sectionSpines(
  { index, table, analysis }: TSpineTable,
  section: number
): TSpineCounts {
  const typeOf = tableColumn(index, table, 'type');
  const spineTypes = index.typeNames.map(() => 0);
  for (const spine of spinesOf(analysis, section)) spineTypes[typeOf(spine)]++;
  const density = sectionDensity(analysis.rows, section);
  return { spines: analysis.rows.spines[section], density, spineTypes };
}

/** A spine in focus: half the view's height as a share of the spine's radius, and at least (µm). */
const SPINE_FRAME = { share: 1.25, least: 0.4 } as const;
/** The cut around a spine in focus: its share of the spine's radius, and at least (µm), so that it is never empty. */
const SPINE_KEEP = { share: 1.02, least: 0.05 } as const;

/** Half the height of a view `aspect` wide per unit of height that holds a spine of `radius` at any turn. */
export function spineFrameHalf(radius: number, aspect: number): number {
  return Math.max(radius * SPINE_FRAME.share, SPINE_FRAME.least) / Math.min(1, aspect);
}

/**
 * µm the cut keeps in front of and behind a spine of `radius` landed on at `frame` half height, now seen at `half`:
 * the spine's sphere, wider as the square of the zoom out.
 */
export function spineCutKeep(radius: number, frame: number, half: number): number {
  const sphere = Math.max(radius * SPINE_KEEP.share, SPINE_KEEP.least);
  return sphere * Math.max(1, (half / frame) ** 2);
}

/** How many times its landing frame a spine in focus is zoomed out from before the view leaves it. */
const SPINE_LEAVE_ZOOM = 2.2;
/** The share of its radius a spine in focus is panned off before the view leaves it. */
const SPINE_LEAVE_PAN = 2 / 3;

/** Whether the view leaves a spine of `radius` in focus: its centre moved `shift` µm off it, or zoomed out to `half`. */
export function leavesSpineFocus(
  shift: number,
  radius: number,
  half: number,
  frame: number
): boolean {
  return (
    shift > Math.max(radius * SPINE_LEAVE_PAN, SPINE_KEEP.least) || half > frame * SPINE_LEAVE_ZOOM
  );
}

/** The middle of the box of the morphology's points (x, y, z, diameter): the view's origin, which it orbits. */
export function viewOrigin(points: Float32Array): [number, number, number] {
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < points.length; i += 4) {
    for (let k = 0; k < 3; k++) {
      lo[k] = Math.min(lo[k], points[i + k]);
      hi[k] = Math.max(hi[k], points[i + k]);
    }
  }
  if (!(lo[0] <= hi[0])) return [0, 0, 0];
  return [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2];
}

export const selectedArbor = (analysis: TAnalysis, selection: TSelection): IArbor | null =>
  selection.arbor === null ? null : (analysis.arbors[selection.arbor] ?? null);

/** The section drawn as selected: none while a spine is in focus. */
export const markedSection = ({ section, spine }: TSelection): number | null =>
  spine === null ? section : null;

/** The one `by` places before or after `current`, wrapping round; the first or the last from none. */
export function stepTo(ids: number[], current: number | null, by: 1 | -1): number | null {
  if (ids.length === 0) return null;
  const at = current === null ? -1 : ids.indexOf(current);
  if (at < 0) return by > 0 ? ids[0] : ids[ids.length - 1];
  return ids[(at + by + ids.length) % ids.length];
}

/** The section's spines as menu options, from the nearest to the soma to the farthest along the neuron. */
export function spineOptions(
  { index, table, analysis }: TSpineTable,
  section: number
): TStepOption[] {
  const typeOf = tableColumn(index, table, 'type');
  const pathToSoma = tableColumn(index, table, 'pathToSoma');
  const path = (spine: number) => {
    const v = pathToSoma(spine);
    return Number.isFinite(v) ? v : Infinity;
  };
  return sortBy(
    spinesOf(analysis, section).map((spine) => ({ spine, path: path(spine) })),
    ['path']
  ).map((s) => ({
    value: s.spine,
    label: `#${s.spine} · ${index.typeNames[typeOf(s.spine)] ?? '–'} · ${formatFixed(s.path, 1)} µm`,
  }));
}

type TKeyArbor = Pick<IArbor, 'index' | 'type'>;

/** An arbor's eye in the key: open where neither it nor its neurite type is hidden. */
export const arborShown = (visibility: TVisibility, arbor: TKeyArbor) =>
  !visibility.hiddenArbors.includes(arbor.index) && !visibility.hiddenTypes.includes(arbor.type);

/** A neurite type's eye in the key: open where it is not hidden and one of its arbors is not either. */
export function typeShown(visibility: TVisibility, arbors: TKeyArbor[], type: number): boolean {
  const hidden = new Set(visibility.hiddenArbors);
  return (
    !visibility.hiddenTypes.includes(type) &&
    arbors.some((a) => a.type === type && !hidden.has(a.index))
  );
}

/** The arbor's eye clicked: showing an arbor whose type was hidden shows it alone of that type. */
export function toggleArbor(
  visibility: TVisibility,
  arbors: TKeyArbor[],
  arbor: TKeyArbor
): TVisibility {
  if (arborShown(visibility, arbor))
    return { ...visibility, hiddenArbors: [...visibility.hiddenArbors, arbor.index] };
  const typeHidden = visibility.hiddenTypes.includes(arbor.type);
  const others = arbors
    .filter((a) => typeHidden && a.type === arbor.type && a.index !== arbor.index)
    .map((a) => a.index);
  return {
    ...visibility,
    hiddenTypes: visibility.hiddenTypes.filter((t) => t !== arbor.type),
    hiddenArbors: [
      ...new Set([...visibility.hiddenArbors.filter((i) => i !== arbor.index), ...others]),
    ],
  };
}

/** The neurite type's eye clicked: showing a type shows all its arbors. */
export function toggleType(
  visibility: TVisibility,
  arbors: TKeyArbor[],
  type: number
): TVisibility {
  if (typeShown(visibility, arbors, type))
    return { ...visibility, hiddenTypes: [...visibility.hiddenTypes, type] };
  const ofType = new Set(arbors.filter((a) => a.type === type).map((a) => a.index));
  return {
    ...visibility,
    hiddenTypes: visibility.hiddenTypes.filter((t) => t !== type),
    hiddenArbors: visibility.hiddenArbors.filter((i) => !ofType.has(i)),
  };
}
