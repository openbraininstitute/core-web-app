import type { Dispatch, ReactNode, SetStateAction } from 'react';
import type * as THREE from 'three';
import type { TSpinyMorphologyPackParts } from '@/api/small-scale-simulator/cell-morphology/spiny-morphology-pack-format';
import type { ViewerTheme } from '@/features/scan-config/components/color-by/contrast';
import type {
  CameraMove,
  ChartKind,
  ColourBy,
  DotKind,
  HitKind,
  InnerKind,
  LoadState,
  MorphologyMode,
  PaintedKind,
} from './helpers';
import type { createViewApi } from './worker/view-api';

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
  /** Place in the list (apical, basal, axon, then the rest; longest first within a type): it fixes the name and the colour. */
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
  /** Where the sections start in the file: the end of the index. */
  base: number;
  /** One row of `index.fields` per spine. */
  table: Float32Array;
  points: Float32Array;
  structure: Int32Array;
  analysis: TAnalysis;
};

/** What is selected: an arbor by its place in the list, a section of it by its row, and a spine in focus. */
export type TSelection = {
  arbor: number | null;
  section: number | null;
  spine: number | null;
};

/** A row of the arbor grid: All arbors, or one arbor. */
export type TArborRow = { id: string; name: string; measures: TMeasures; colour: string | null };

export type TStatisticsRow = { label: string; value: ReactNode; unit?: string };

export type TSpineTable = Pick<TSpinyMorphology, 'index' | 'table' | 'analysis'>;

export type TSpineCounts = Pick<TMeasures, 'spines' | 'density' | 'spineTypes'>;

export type TCameraMove = (typeof CameraMove)[keyof typeof CameraMove];

export type TSelect = (selection: TSelection, camera?: TCameraMove) => void;

export type TColourBy = (typeof ColourBy)[keyof typeof ColourBy];

/** The colours in use: the neurites' by SWC type, and the arbors' by index where one was picked. */
export type TPalette = {
  soma: string;
  neurites: Record<number, string>;
  arbors: Record<number, string>;
  spineTypes: Record<string, string>;
};

/** The colours outside the 3D view, which do not follow the soma's. */
export type TMarkPalette = Omit<TPalette, 'soma'>;

/** One per background, as the morphology viewer's. */
export type TPalettes = { light: TPalette; dark: TPalette };

/** What a colour is picked for. */
export type TPainted =
  | { kind: typeof PaintedKind.Soma }
  | { kind: typeof PaintedKind.Neurite; type: number }
  | { kind: typeof PaintedKind.Arbor; index: number }
  | { kind: typeof PaintedKind.SpineType; name: string };

export type TPaletteControl = {
  palette: TPalette;
  /** Whether any colour was picked. */
  picked: boolean;
  setColour(painted: TPainted, colour: string): void;
  reset(): void;
};

export type TChartKind = (typeof ChartKind)[keyof typeof ChartKind];

/** What a chart of the Statistics pane is drawn from. */
export type TChartInput = {
  morphology: TSpinyMorphology;
  /** The selected arbor: the others fade, and the spine length is its spines'. */
  selected: number | null;
  /** Per arbor index. */
  colours: string[];
  palette: TMarkPalette;
  measure: TMeasure;
};

export type TMeasureColumn = {
  key: TMeasure;
  label: string;
  unit: string;
  show: (m: TMeasures) => string;
};

/** What the view part is read with: the index, the spine table, and the view's origin in the file's frame. */
export type TPackLayout = Pick<TSpinyMorphology, 'index' | 'base' | 'table'> & { origin: TVec3 };

/** A mesh in µm around the view's origin, with four 8-bit normals a vertex, the fourth 0. */
export type TSurface = {
  positions: Float32Array;
  normals: Int8Array;
  indices: Uint16Array | Uint32Array;
};

/** Spines `first` to `end` in one mesh, each vertex with its spine's number. */
export type TSpineChunk = TSurface & {
  spineIds: Float32Array;
  /** Where each spine's triangles start in `indices`, and where the last ends. */
  starts: Uint32Array;
  first: number;
  end: number;
  /** Centre and radius. */
  sphere: [number, number, number, number];
};

/** The pack's view part, read: the soma, and the spines simplified. */
export type TSpinyView = { soma: TSurface; chunks: TSpineChunk[] };

export type TFullSpine = { spine: number; surface: TSurface };

/** What the pointer is over. */
export type THit =
  | { kind: typeof HitKind.Spine; spine: number }
  | { kind: typeof HitKind.Section; row: number }
  | { kind: typeof HitKind.Soma };

export type TMorphologyMode = (typeof MorphologyMode)[keyof typeof MorphologyMode];

/** The 3D view's settings, remembered in this browser. */
export type TViewSettings = {
  morphology: TMorphologyMode;
  meshShown: boolean;
  meshOpacity: number;
  meshColor: string;
  somaShown: boolean;
  spinesShown: boolean;
  wireframe: boolean;
  fullDetail: boolean;
  sectionLine: boolean;
  centreDots: boolean;
  surfaceDots: boolean;
  ao: boolean;
  spin: boolean;
  scalebar: boolean;
  dark: boolean;
};

/** What the key hides, and whether the arbors that are not selected leave the view. */
export type TVisibility = {
  hiddenTypes: number[];
  hiddenArbors: number[];
  hiddenSpineTypes: number[];
  onlySelected: boolean;
};

export type TLoadState = (typeof LoadState)[keyof typeof LoadState];

/** How far the 3D view's two loads are: the view part, and the tube. */
export type TViewLoad = { view: TLoadState; tube: TLoadState };

/** The pack Bluenaas has ready, under its digest. */
export type TReadyPack = { sha256: string; parts: TSpinyMorphologyPackParts };

/** A mesh as the pack stores it, positions in its own frame. */
export type TStoredMesh = {
  positions: Float32Array;
  normals: Float32Array | null;
  indices: Uint32Array;
};

/** A spine's placement: its rotation (x, y, z, w) and where it goes, in the view's frame. */
export type TPlacement = { rotation: [number, number, number, number]; at: TVec3 };

/** What the view worker keeps of the view part to fetch full spines: their offsets and codecs, and where they go. */
export type TFullIndex = {
  offsets: Uint32Array;
  codecs: Uint8Array;
  start: number;
  where: TPlacement[];
};

/** "Rotate about the spine's axis" in the spine's card. */
export type TSpinControl = { value: boolean; onChange(on: boolean): void };

/** A menu option; its `note` shows at the end of its line in the open list, not in the closed menu. */
export type TStepOption = { value: number; label: string; note?: string };

export type TDotKind = (typeof DotKind)[keyof typeof DotKind];

/** The uniforms every reconstructed layer shares: the occlusion it is darkened by, and the state textures. */
export type TSharedUniforms = {
  tForwardAO: { value: THREE.Texture | null };
  uAOAmount: { value: number };
  uBufferSize: { value: THREE.Vector2 };
  uInnerBias: { value: number };
  tSpineState: { value: THREE.Texture | null };
  tSwapped: { value: THREE.Texture | null };
  tSectionState: { value: THREE.Texture | null };
};

export type TShellUniforms = {
  uColor: { value: THREE.Color };
  uOpacity: { value: number };
  uFresnel: { value: number };
  uPower: { value: number };
};

/** Per spine, from the table: what the view reads to place, swap and focus it, in the view's frame. */
export type TSpineData = {
  types: Uint8Array;
  centres: Float32Array;
  radii: Float32Array;
  axes: Float32Array;
  /** Where the spine is placed on the surface, and its centre position, as the file gives them. */
  positions: Float32Array;
  centrePositions: Float32Array;
  fullTriangles: Float32Array;
};

export type TInnerKind = (typeof InnerKind)[keyof typeof InnerKind];

/** A texel per item, and its bytes. */
export type TStateTexture = THREE.DataTexture & { image: { data: Uint8Array } };

export type TViewApi = ReturnType<typeof createViewApi>;

export type TUpdateViewSettings = (patch: Partial<TViewSettings>) => void;

export type TSpinyKeyProps = {
  morphology: TSpinyMorphology;
  colourBy: TColourBy;
  onColourBy(colourBy: TColourBy): void;
  colours: TPaletteControl;
  visibility: TVisibility;
  onVisibility: Dispatch<SetStateAction<TVisibility>>;
  settings: TViewSettings;
  update: TUpdateViewSettings;
  meshAvailable: boolean;
  theme: ViewerTheme;
};

export type TSpinyViewProps = Omit<TSpinyKeyProps, 'meshAvailable' | 'theme'> & {
  morphologyId: string;
  pack: TReadyPack;
  /** The EM mesh the morphology was skeletonized from, where the run says. */
  meshId: string | null;
  selection: TSelection;
  camera: TCameraMove;
  onSelect: TSelect;
  /** The rotate button's choice, a new object per click. */
  spineSpin: { on: boolean };
  /** Whether the focused spine turns. */
  onSpineSpin(on: boolean): void;
};
