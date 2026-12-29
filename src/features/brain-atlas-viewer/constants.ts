import { SPECIES_TAXONOMY_IDS } from '@/features/brain-region-hierarchy/types';
import { cn } from '@/utils/css-class';

import type {
  IAppearance,
  IAtlasPresentation,
  IBackgroundSettings,
  IBrainAngleSettings,
  ILookSettings,
  IMetricSettings,
  IPartBudget,
  TBrainAngle,
  TBrainBackground,
  TBrainLook,
  TDetailLevel,
  TRegionMetric,
} from '@/features/brain-atlas-viewer/types';

export const DetailLevel = { Full: 'full', Preview: 'preview', Card: 'card' } as const;

export const Hemisphere = { Closed: 'closed', Outer: 'outer', All: 'all' } as const;

export const BrainLook = {
  Calm: 'calm',
  Atlas: 'atlas',
  Tissue: 'tissue',
  Grayscale: 'grayscale',
  Glass: 'glass',
  Print: 'print',
} as const;

export const ColorTone = { Own: 'own', Calm: 'calm', Tint: 'tint', Gray: 'gray' } as const;

export const RegionMetric = { None: 'none', Volume: 'volume', Density: 'density' } as const;

export const ANATOMY_ONLY = 'Anatomy only';

export const CANNOT_DRAW = 'This browser cannot draw the 3D brain';

export const UNCOVERED = { x: 0, y: 0 };

export const NO_VALUE_COLOR = '#6B7687';

export const LOOKS: Record<TBrainLook, ILookSettings> = {
  [BrainLook.Calm]: {
    name: 'Blue tones',
    about: 'Each region in its own shade of blue',
    tone: ColorTone.Calm,
    backdrop: null,
    spread: [1.55, 0.42],
    sheen: 1,
    grooves: 1,
    xray: false,
    cells: true,
    glass: 1,
    ink: 0,
    glow: 0.13,
  },
  [BrainLook.Atlas]: {
    name: 'Atlas colours',
    about: 'The official colours of the atlas',
    tone: ColorTone.Own,
    backdrop: null,
    spread: [1.55, 0.42],
    sheen: 1,
    grooves: 1,
    xray: false,
    cells: true,
    glass: 1,
    ink: 0,
    glow: 0.13,
  },
  [BrainLook.Tissue]: {
    name: 'Natural tissue',
    about: 'The colour of a real brain',
    tone: ColorTone.Tint,
    backdrop: '#12080D',
    spread: [1.9, 0.5],
    sheen: 1.5,
    grooves: 1,
    xray: false,
    cells: false,
    glass: 0.35,
    ink: 0,
    glow: 0.15,
  },
  [BrainLook.Grayscale]: {
    name: 'Grayscale',
    about: 'Shape only, colour on hover',
    tone: ColorTone.Gray,
    backdrop: '#101317',
    spread: [1.6, 0.5],
    sheen: 0.35,
    grooves: 1,
    xray: false,
    cells: false,
    glass: 0.45,
    ink: 0,
    glow: 0,
  },
  [BrainLook.Glass]: {
    name: 'Glass brain',
    about: 'See through every region',
    tone: ColorTone.Calm,
    backdrop: '#000B1F',
    spread: [1.8, 0.4],
    sheen: 0,
    grooves: 0,
    xray: true,
    cells: false,
    glass: 0.8,
    ink: 0,
    glow: 0.16,
  },
  [BrainLook.Print]: {
    name: 'Print',
    about: 'Matte colours on white, for figures',
    tone: ColorTone.Calm,
    backdrop: '#FFFFFF',
    spread: [1, 1],
    sheen: 0,
    grooves: 0.7,
    xray: false,
    cells: false,
    glass: 0.9,
    ink: 1,
    glow: 0,
  },
};

export const METRICS: Record<TRegionMetric, IMetricSettings> = {
  [RegionMetric.None]: {
    name: 'Region identity',
    about: 'The colours of the chosen style',
    isLog: false,
  },
  [RegionMetric.Volume]: {
    name: 'Volume',
    about: "Share of the brain's volume",
    isLog: true,
  },
  [RegionMetric.Density]: {
    name: 'Neuron density',
    about: 'Neurons per cubic millimetre',
    isLog: true,
  },
};

export const SCALE_COLORS = [
  '#E3EFFB',
  '#C6DFF7',
  '#A2CAF1',
  '#7AB1EA',
  '#5496E1',
  '#357BD6',
  '#2462C6',
  '#1D4BAE',
];

export const DEFAULT_BRAIN_LOOK: TBrainLook = BrainLook.Calm;

const STORAGE_VERSION = 202612241;

export const BRAIN_LOOK_KEY = `brain-atlas:${STORAGE_VERSION}:state:look`;

export const BrainBackground = {
  Glass: 'glass',
  Blue: 'blue',
  Black: 'black',
} as const;

export const BRAIN_BACKGROUND_KEY = `brain-atlas:${STORAGE_VERSION}:state:background`;

export const DEFAULT_BRAIN_BACKGROUND: TBrainBackground = BrainBackground.Glass;

const FROSTED =
  '[--brain-ink:var(--color-primary-9)] [--brain-title:var(--color-neutral-4)] [--brain-accent:var(--color-primary-7)] [--brain-pane:var(--color-white)] [--brain-tint:9%]';

const DARK =
  '[--brain-ink:var(--color-white)] [--brain-title:var(--color-neutral-2)] [--brain-accent:var(--color-primary-3)] [--brain-tint:26%]';

/** A control's small title, and the value under it. */
export const CONTROL_TITLE = 'text-xs leading-none font-normal text-(--brain-title)/85';
export const CONTROL_VALUE = 'text-base leading-5 font-bold';

export const GLASS_PANEL =
  '[@media(prefers-reduced-transparency:reduce)]:bg-(--brain-pane) rounded-2xl border-0 bg-(--brain-pane)/60 shadow-lg backdrop-blur-xl backdrop-saturate-150 contrast-more:bg-(--brain-pane)';

export const BACKGROUNDS: Record<TBrainBackground, IBackgroundSettings> = {
  [BrainBackground.Glass]: {
    name: 'Glass',
    about: 'Bright frosted glass',
    backdrop: '#F7F9FC',
    isFrosted: true,
    isNeutral: false,
    surface: cn(FROSTED, '[--brain-backdrop:#f7f9fc]'),
  },
  [BrainBackground.Black]: {
    name: 'Black',
    about: 'Neutral and dark',
    backdrop: '#0B0C0E',
    isFrosted: false,
    isNeutral: true,
    surface: cn(
      DARK,
      '[--brain-pane:var(--color-neutral-6)] [--brain-backdrop:#0b0c0e] [--brain-tint:0%]'
    ),
  },
  [BrainBackground.Blue]: {
    name: 'Blue',
    about: 'Deep navy',
    backdrop: null,
    isFrosted: false,
    isNeutral: false,
    surface: cn(
      DARK,
      '[--brain-pane:var(--color-primary-10)] [--brain-backdrop:var(--color-primary-9)]'
    ),
  },
};

export const ATLAS_APPEARANCE: IAppearance = {
  look: LOOKS[BrainLook.Atlas],
  background: BACKGROUNDS[BrainBackground.Blue],
  colors: null,
};

export const BrainAngle = { Front: 'front', Side: 'side', Top: 'top' } as const;

export const BRAIN_ANGLES: Record<TBrainAngle, IBrainAngleSettings> = {
  [BrainAngle.Front]: { name: 'Front', eye: [0, 0, 1], up: [0, 1, 0] },
  [BrainAngle.Side]: { name: 'Side', eye: [1, 0, 0], up: [0, 1, 0] },
  [BrainAngle.Top]: { name: 'Top', eye: [0, 1, 0], up: [0, 0, 1] },
};

export const PART_BUDGET: Record<TDetailLevel, IPartBudget> = {
  [DetailLevel.Full]: { parts: 72, bytes: 21_000_000 },
  [DetailLevel.Preview]: { parts: 24, bytes: 2_500_000 },
  [DetailLevel.Card]: { parts: 24, bytes: 2_500_000 },
};

export const EMPTY_MESH_BYTES = 512;

export const CLICK_PX = 5;

export const CHILDREN_COVERAGE = 0.5;

export const CALM = {
  hue: 194,
  span: 36,
  saturation: 0.52,
  pale: 0.14,
  darkest: 0.43,
  lightness: 0.3,
  contrast: 0.12,
} as const;

export const DEFAULT_PRESENTATION: IAtlasPresentation = {
  up: [0, 0, 1],
  front: [0, 1, 0],
  smoothing: 8,
  azimuth: 38,
  elevation: 22,
  tint: '#D9C8C4',
};

export const ATLAS_PRESENTATIONS: Record<string, IAtlasPresentation> = {
  [SPECIES_TAXONOMY_IDS.MUS_MUSCULUS]: {
    up: [0, -1, 0],
    front: [-1, 0, 0],
    smoothing: 3,
    azimuth: 58,
    elevation: 30,
    tint: '#EDB9B0',
  },
  [SPECIES_TAXONOMY_IDS.HOMO_SAPIENS]: {
    up: [0, 0, 1],
    front: [0, 1, 0],
    smoothing: 10,
    azimuth: 60,
    elevation: 14,
    tint: '#EFC0B6',
  },
  [SPECIES_TAXONOMY_IDS.RATTUS_NORVEGICUS]: {
    up: [0, 0, 1],
    front: [0, 1, 0],
    smoothing: 8,
    azimuth: 58,
    elevation: 30,
    tint: '#EDB9B0',
  },
  [SPECIES_TAXONOMY_IDS.DROSOPHILA_MELANOGASTER]: {
    up: [0, -1, 0],
    front: [0, 0, -1],
    smoothing: 12,
    azimuth: 14,
    elevation: 12,
    tint: '#F0D2B8',
  },
};

export const WHOLE_BRAIN_COLOR = '#096dd9';
