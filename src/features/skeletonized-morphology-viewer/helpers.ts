import { match } from 'ts-pattern';

import {
  SWC_APICAL,
  SWC_AXON,
  SWC_BASAL,
} from '@/features/entities/cell-morphology/morpho-viewer/engine/swc';
import { formatNumber } from '@/utils/format';

import type { IArbor, TAnalysis, TColourBy, TMeasureColumn, TMeasures, TSelection } from './types';

/** The morphology viewer's neurite colours, by SWC type. */
export const NEURITE_COLORS: Record<number, string> = {
  [SWC_AXON]: '#0033aa',
  [SWC_BASAL]: '#ff0000',
  [SWC_APICAL]: '#ff00ff',
};
export const OTHER_NEURITE = '#8f98a8';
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

export const ColourBy = {
  Type: 'type',
  Arbor: 'arbor',
  SpineType: 'spine-type',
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

export const selectedArbor = (analysis: TAnalysis, selection: TSelection): IArbor | null =>
  selection.arbor === null ? null : (analysis.arbors[selection.arbor] ?? null);

/** The section `by` places before or after `section` among the arbor's rows, wrapping round. */
export function stepSection(rows: number[], section: number | null, by: 1 | -1): number | null {
  if (rows.length === 0) return null;
  const at = section === null ? -1 : rows.indexOf(section);
  if (at < 0) return by > 0 ? rows[0] : rows[rows.length - 1];
  return rows[(at + by + rows.length) % rows.length];
}
