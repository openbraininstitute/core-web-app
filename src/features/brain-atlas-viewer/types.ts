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
  backdrop: string | null;
  isFrosted: boolean;
  isNeutral: boolean;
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
  eye: TVec3;
  up: TVec3;
  away: number;
}

export interface IBrainPicture {
  image: HTMLCanvasElement;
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
  zoom?: number;
  isSolid?: boolean;
}

export interface IStoredBrain {
  file: string;
  label: string;
  presentation: IAtlasPresentation;
}

export type TBrainOrigin =
  | { atlasId: string; stored?: undefined }
  | { atlasId?: undefined; stored: IStoredBrain };

export interface IAtlasFiles {
  full: string;
  preview: string;
  card: string;
  cells?: Readonly<Record<string, string>>;
}

export interface IPackedMesh {
  vertices: number;
  indices: number;
  fine: number;
  min: TVec3;
  step: TVec3;
  sizes: [places: number, facings: number, fine: number, rest: number];
}

interface IPackedRegion extends IBrainPart {
  acronym: string;
  volume: number;
}

export interface IPackHeader {
  placement: IPlacement;
  shell: IPackedMesh;
  parts: (IPackedRegion & { mesh: IPackedMesh })[];
}

export interface IBrainPack {
  placement: IPlacement;
  shell: IBrainSurface;
  parts: (IPackedRegion & { surface: IBrainSurface })[];
}

export type TBrainContents =
  | { atlasId: string; pack: IBrainPack | null }
  | { atlasId?: undefined; pack: IBrainPack };

export interface IShownPart {
  part: IBrainPart;
  surface: IBrainSurface;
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
  data: Uint8Array<ArrayBuffer>;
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

export interface IPointedRegion {
  part: IBrainPart;
  within: ReadonlySet<string>;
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
