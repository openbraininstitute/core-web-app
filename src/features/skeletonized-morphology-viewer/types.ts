import type { TSpinyMorphologyPackParts } from '@/api/small-scale-simulator/cell-morphology/spiny-morphology-pack-format';
import type { ColourBy } from './helpers';

export type TVec3 = [number, number, number];

/** The pack's JSON index, as Bluenaas writes it (its `docs/format.md`). */
export type TPackIndex = {
  neuron: string;
  spines: number;
  fields: string[];
  typeNames: string[];
  morphology: { points: number; sections: number };
  soma: { triangles: number; codec: number };
  sections: { name: string; offset: number; length: number }[];
  parts: TSpinyMorphologyPackParts;
};

export type TPackPart = keyof TSpinyMorphologyPackParts;

/** Where the pack is read from, and which one it is. */
export type TPackRequest = {
  url: string;
  headers: Record<string, string>;
  sha256: string;
  parts: TSpinyMorphologyPackParts;
};

export type TMeasures = {
  sections: number;
  branchPoints: number;
  terminals: number;
  maxOrder: number;
  length: number;
  maxPath: number;
  maxRadial: number;
  meanDiameter: number;
  surface: number;
  volume: number;
  spines: number;
  density: number;
  /** Spines per type, in the order of the pack's type names. */
  spineTypes: number[];
};

export type TMeasure = Exclude<keyof TMeasures, 'spineTypes'>;

export interface IArbor extends TMeasures {
  /** Place in the list, longest first: it fixes the name and the colour. */
  index: number;
  root: number;
  type: number;
  name: string;
  rows: number[];
  /** Box of its points, in the file's frame. */
  min: TVec3;
  max: TVec3;
}

/** An arbor as the analysis finds it, before it is ranked and named. */
export type TFoundArbor = Omit<IArbor, 'index' | 'name'> & { diamLen: number };

export type TSpineInput = {
  /** x, y, z per spine, in the file's frame. */
  positions: Float32Array;
  sections: Int32Array;
  types: Uint8Array;
  typeCount: number;
};

/** Per row of the file's structure. `arbor` is -1 for the soma. */
export type TSectionRows = {
  first: Int32Array;
  end: Int32Array;
  type: Int32Array;
  parent: Int32Array;
  arbor: Int32Array;
  order: Int32Array;
  length: Float64Array;
  pathStart: Float64Array;
  meanDiameter: Float64Array;
  spines: Int32Array;
};

export type TAnalysis = {
  arbors: IArbor[];
  totals: TMeasures;
  soma: { centre: TVec3; radius: number };
  rows: TSectionRows;
  sholl: { step: number; radii: number[]; counts: Int32Array[] };
  /** Per spine: its arbor and its row as assigned here. */
  spineArbor: Int32Array;
  spineRow: Int32Array;
  /** Spines whose row in the file was not usable and that took the nearest one. */
  reassigned: number;
  unassigned: number;
};

/** The pack's morphology part, read and measured. */
export type TSpinyMorphology = {
  index: TPackIndex;
  /** One row of `index.fields` per spine. */
  table: Float32Array;
  points: Float32Array;
  structure: Int32Array;
  analysis: TAnalysis;
};

/** What is selected: an arbor by its place in the list, and a section of it by its row. */
export type TSelection = {
  arbor: number | null;
  section: number | null;
};

/** A row of the arbor grid: All arbors, or one arbor. */
export type TArborRow = { id: string; name: string; measures: TMeasures; colour: string | null };

export type TStatisticsRow = [label: string, value: string];

export type TColourBy = (typeof ColourBy)[keyof typeof ColourBy];

export type TMeasureColumn = {
  key: TMeasure;
  label: string;
  unit: string;
  show: (m: TMeasures) => string;
};
