import { match } from 'ts-pattern';

import {
  SWC_APICAL,
  SWC_AXON,
  SWC_BASAL,
} from '@/features/entities/cell-morphology/morpho-viewer/engine/swc';
import { LIGHT_PALETTE } from '@/features/entities/cell-morphology/morpho-viewer/palettes';
import { formatNumber } from '@/utils/format';

import { tableColumn } from './pack/format';

import type {
  IArbor,
  TAnalysis,
  TColourBy,
  TMeasureColumn,
  TMeasures,
  TSelection,
  TSpineCounts,
  TSpinyMorphology,
  TStatisticsRow,
  TVisibility,
} from './types';

/** The morphology viewer's neurite colours, by SWC type. */
export const NEURITE_COLORS: Record<number, string> = {
  [SWC_AXON]: LIGHT_PALETTE.axon,
  [SWC_BASAL]: LIGHT_PALETTE.basalDendrite,
  [SWC_APICAL]: LIGHT_PALETTE.apicalDendrite,
};
export const NEURITE_LABELS: Record<number, string> = {
  [SWC_AXON]: 'Axon',
  [SWC_BASAL]: 'Basal dendrite',
  [SWC_APICAL]: 'Apical dendrite',
};
const OTHER_NEURITE_LABEL = 'Other neurite';
export const OTHER_NEURITE = '#8f98a8';
export const SOMA_COLOR = '#d9925b';
/** The selected section, on any neurite or arbor colour. */
export const SECTION_HIGHLIGHT = '#ffd400';
export const DotKind = { Centre: 'centre', Surface: 'surface' } as const;
/** The dots at each spine's centre and surface positions. */
export const DOT_COLORS = { [DotKind.Centre]: '#ffffff', [DotKind.Surface]: '#ffc400' } as const;
/** One colour per arbor, longest first. */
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
];
export const SPINE_TYPE_COLORS: Record<string, string> = {
  mushroom: '#a552b7',
  thin: '#34a88d',
  stubby: '#d0792a',
  filopodium: '#c81e48',
  branched: '#2f6fdb',
  irregular: '#8b93a3',
  undefined: '#b5b9c2',
};
export const OTHER_SPINE_TYPE = '#8b93a3';

export const HitKind = { Spine: 'spine', Section: 'section', Soma: 'soma' } as const;

export const ClickKind = { Select: 'select', Focus: 'focus', None: 'none' } as const;

export const LoadState = { Loading: 'loading', Ready: 'ready', Failed: 'failed' } as const;

export const MorphologyMode = { Tube: 'tube', Line: 'line', Off: 'off' } as const;

export const InnerKind = { Plain: 'plain', Spine: 'spine', Section: 'section' } as const;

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

/** The arbor's colour under `colourBy`; grey where the neurites go grey, by spine type. */
export function arborColour(arbor: Pick<IArbor, 'index' | 'type'>, colourBy: TColourBy): string {
  return match(colourBy)
    .with(ColourBy.Type, () => NEURITE_COLORS[arbor.type] ?? OTHER_NEURITE)
    .with(ColourBy.Arbor, () => ARBOR_COLORS[arbor.index % ARBOR_COLORS.length])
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

/** The spine types present in `m`, most first. */
export function spineTypeCounts(
  typeNames: string[],
  m: Pick<TMeasures, 'spineTypes'>
): { name: string; count: number; colour: string }[] {
  return typeNames
    .map((name, t) => ({
      name,
      count: m.spineTypes[t] ?? 0,
      colour: SPINE_TYPE_COLORS[name] ?? OTHER_SPINE_TYPE,
    }))
    .filter((e) => e.count > 0)
    .sort((a, b) => b.count - a.count);
}

const micrometres = (label: string, value: number, digits: number): TStatisticsRow => ({
  label,
  value: formatFixed(value, digits),
  unit: 'µm',
});

/** The measures an arbor and the neuron share, but for their spines. */
const measureRows = (m: TMeasures): TStatisticsRow[] =>
  MEASURES.filter(({ key }) => key !== 'spines' && key !== 'density').map(
    ({ label, unit, show }) => ({ label, value: show(m), unit })
  );

export function neuronRows({ arbors, totals, soma }: TAnalysis): TStatisticsRow[] {
  const counts = new Map<string, number>();
  for (const { type } of arbors) {
    const label = NEURITE_LABELS[type] ?? OTHER_NEURITE_LABEL;
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return [
    ...[...counts].map(([label, n]) => ({ label: `${label}s`, value: formatInt(n) })),
    ...measureRows(totals),
    micrometres('Soma radius', soma.radius, 2),
    { label: 'Soma centre', value: soma.centre.map((v) => formatFixed(v, 1)).join(', ') },
  ];
}

export function arborRows({ totals }: TAnalysis, arbor: IArbor): TStatisticsRow[] {
  const share = totals.length > 0 ? (arbor.length / totals.length) * 100 : 0;
  const [length, ...rest] = measureRows(arbor);
  return [
    { label: 'Type', value: NEURITE_LABELS[arbor.type] ?? OTHER_NEURITE_LABEL },
    length,
    { label: 'Of the neuron', value: formatFixed(share, 1), unit: '%' },
    ...rest,
  ];
}

export function sectionRows({ rows }: TAnalysis, section: number): TStatisticsRow[] {
  const length = rows.length[section];
  const spines = rows.spines[section];
  return [
    micrometres('Length', length, 1),
    { label: 'Branch order', value: String(rows.order[section]) },
    micrometres('Mean diameter', rows.meanDiameter[section], 2),
    micrometres('Starts at', rows.pathStart[section], 1),
    { label: 'Points', value: formatInt(rows.end[section] - rows.first[section]) },
    { label: 'Spines', value: formatInt(spines) },
    { label: 'Spines / µm', value: formatFixed(length > 0 ? spines / length : 0, 3) },
  ];
}

export function spineRows(morphology: TSpineTable, spine: number): TStatisticsRow[] {
  const field = (name: string) => tableColumn(morphology.index, morphology.table, name)(spine);
  return [
    micrometres('Length', field('length'), 2),
    micrometres('Head length', field('headLength'), 2),
    micrometres('Neck length', field('neckLength'), 2),
    { label: 'Surface area', value: formatFixed(field('area'), 3), unit: 'µm²' },
    micrometres('Path to soma', field('pathToSoma'), 1),
    micrometres('Straight to soma', straightToSoma(morphology, spine), 1),
  ];
}

export function sectionSpines(
  { index, table, analysis }: TSpineTable,
  section: number
): TSpineCounts {
  const typeOf = tableColumn(index, table, 'type');
  const spineTypes = index.typeNames.map(() => 0);
  analysis.spineRow.forEach((row, spine) => {
    if (row === section) spineTypes[typeOf(spine)]++;
  });
  const spines = analysis.rows.spines[section];
  const length = analysis.rows.length[section];
  return { spines, density: length > 0 ? spines / length : 0, spineTypes };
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

type TSpineTable = Pick<TSpinyMorphology, 'index' | 'table' | 'analysis'>;

/** From the spine to the soma's centre in a straight line, in µm. */
export function straightToSoma({ index, table, analysis }: TSpineTable, spine: number): number {
  const { centre } = analysis.soma;
  const [x, y, z] = ['x', 'y', 'z'].map((f) => tableColumn(index, table, f)(spine));
  return Math.hypot(x - centre[0], y - centre[1], z - centre[2]);
}

export const selectedArbor = (analysis: TAnalysis, selection: TSelection): IArbor | null =>
  selection.arbor === null ? null : (analysis.arbors[selection.arbor] ?? null);

/** The section `by` places before or after `section` among the arbor's rows, wrapping round. */
export function stepSection(rows: number[], section: number | null, by: 1 | -1): number | null {
  if (rows.length === 0) return null;
  const at = section === null ? -1 : rows.indexOf(section);
  if (at < 0) return by > 0 ? rows[0] : rows[rows.length - 1];
  return rows[(at + by + rows.length) % rows.length];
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
