import type {
  BrainAngle,
  BrainBackground,
  BrainLook,
  ColorTone,
  DetailLevel,
  Hemisphere,
  RegionMetric,
} from '@/features/brain-atlas-viewer/constants';

export type TVec3 = [number, number, number];

export type TDetailLevel = (typeof DetailLevel)[keyof typeof DetailLevel];
export type THemisphere = (typeof Hemisphere)[keyof typeof Hemisphere];

export type TBrainLook = (typeof BrainLook)[keyof typeof BrainLook];
export type TBrainBackground = (typeof BrainBackground)[keyof typeof BrainBackground];
export type TColorTone = (typeof ColorTone)[keyof typeof ColorTone];
export type TRegionMetric = (typeof RegionMetric)[keyof typeof RegionMetric];

export interface ILookSettings {
  name: string;
  about: string;
  tone: TColorTone;
  backdrop: string | null;
  spread: [number, number];
  sheen: number;
  grooves: number;
  xray: boolean;
  cells: boolean;
  glass: number;
  ink: number;
  glow: number;
}

export interface IBackgroundSettings {
  name: string;
  about: string;
  /** Null keeps the backdrop of the chosen style. */
  backdrop: string | null;
  isFrosted: boolean;
  /** The colours of the text and panels that lie on it. */
  surface: string;
}

export interface IAppearance {
  look: ILookSettings;
  background: IBackgroundSettings;
  colors: ReadonlyMap<string, string> | null;
}

export type TBrainAngle = (typeof BrainAngle)[keyof typeof BrainAngle];

export interface IBrainAngleSettings {
  name: string;
  /** Where the camera stands and what is up in the picture; x is the side, y the top and z the front. */
  eye: TVec3;
  up: TVec3;
  /** How much farther than usual the camera stands. */
  away: number;
}

export interface IBrainPicture {
  image: HTMLCanvasElement;
  /** Whether the corner where the watermark goes is dark. */
  isDark: boolean;
}

export type TBrainActions = {
  recenter: () => void;
  lookFrom: (angle: TBrainAngle) => void;
  capture: () => IBrainPicture | undefined;
  isSpinning: boolean;
  setSpinning: (isSpinning: boolean) => void;
};

export interface IAtlasPresentation {
  up: TVec3;
  front: TVec3;
  smoothing: number;
  azimuth: number;
  elevation: number;
  tint: string;
  /** 1 by default; more brings the camera closer. */
  zoom?: number;
  /** Every part is on the surface, so nothing is cut away to look inside. */
  isSolid?: boolean;
}

export interface IStoredBrain {
  file: string;
  label: string;
  presentation: IAtlasPresentation;
}

export interface IStoredMesh {
  start: number;
  size: number;
}

export interface IStoredRegion extends IStoredMesh, IBrainPart {
  acronym: string;
  volume: number;
}

export interface IStoredBrainFile {
  shell: IStoredMesh;
  regions: IStoredRegion[];
  meshes: ArrayBuffer;
}

export interface IPlacement {
  axes: [TVec3, TVec3, TVec3];
  centre: TVec3;
  scale: number;
}

export interface IBrainSurface {
  positions: Float32Array;
  normals: Int16Array;
  indices: Uint16Array | Uint32Array;
  fine: number;
}

export interface IPlacedSurface {
  surface: IBrainSurface;
  placement: IPlacement;
}

export interface ICellVolume {
  data: Uint8Array;
  size: TVec3;
  min: TVec3;
  max: TVec3;
  count: number;
}

export interface IBrainPart {
  id: string;
  name: string;
  color: string;
}

export interface IRegionNode extends IBrainPart {
  acronym: string;
  annotation: number;
  children: IRegionNode[];
}

export interface IRegionMeasure {
  bytes: number;
  volume: number;
}

export interface IPartBudget {
  parts: number;
  bytes: number;
}

export interface IHoveredPart extends IBrainPart {
  x: number;
  y: number;
}

export interface IWorldView {
  color: string;
  covered: { x: number; y: number };
}

export interface IRegionEntry extends IBrainPart {
  acronym: string;
  depth: number;
  parent: string | null;
  hasShape: boolean;
}

export interface IRegionValues {
  shares: ReadonlyMap<string, number>;
  neurons: ReadonlyMap<string, number>;
  densities: ReadonlyMap<string, number>;
}

export interface IColorScale {
  colors: ReadonlyMap<string, string>;
  low: number;
  high: number;
}

export interface IMetricSettings {
  name: string;
  about: string;
  isLog: boolean;
}
