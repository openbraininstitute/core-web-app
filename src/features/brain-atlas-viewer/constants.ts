import { SPECIES_TAXONOMY_IDS } from '@/features/brain-region-hierarchy/types';

import type {
  IAtlasPresentation,
  ILookSettings,
  IMetricSettings,
  IPartBudget,
  TBrainLook,
  TDetailLevel,
  TRegionMetric,
} from '@/features/brain-atlas-viewer/types';

export const DetailLevel = { Full: 'full', Preview: 'preview' } as const;

export const Hemisphere = { Closed: 'closed', Outer: 'outer', All: 'all' } as const;

export const BrainLook = {
  Atlas: 'atlas',
  Tissue: 'tissue',
  Grayscale: 'grayscale',
  Glass: 'glass',
  Print: 'print',
} as const;

export const ColorTone = { Own: 'own', Tint: 'tint', Gray: 'gray' } as const;

export const RegionMetric = { None: 'none', Volume: 'volume', Density: 'density' } as const;

export const NO_VALUE_COLOR = '#6B7687';

export const LOOKS: Record<TBrainLook, ILookSettings> = {
  [BrainLook.Atlas]: {
    name: 'Atlas colours',
    about: 'Each region in its atlas colour',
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
    tone: ColorTone.Own,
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
    tone: ColorTone.Own,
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
  '#1C5460',
  '#3C6D56',
  '#687B3E',
  '#9D892B',
  '#D29343',
  '#F8A17B',
  '#FDB7BC',
  '#FACCFA',
];

export const BRAIN_LOOK_KEY = 'brain-atlas:202612241:state:look';

export const PART_BUDGET: Record<TDetailLevel, IPartBudget> = {
  [DetailLevel.Full]: { parts: 72, bytes: 21_000_000 },
  [DetailLevel.Preview]: { parts: 24, bytes: 2_500_000 },
};

export const EMPTY_MESH_BYTES = 512;

export const CHILDREN_COVERAGE = 0.5;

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

/** Stands for the whole brain, whose own atlas colour is white. */
export const WHOLE_BRAIN_COLOR = '#096dd9';
