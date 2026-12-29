import { SPECIES_TAXONOMY_IDS } from '@/features/brain-region-hierarchy/types';

import type {
  IAtlasFiles,
  IAtlasPresentation,
  IStoredBrain,
  TBrainOrigin,
} from '@/features/brain-atlas-viewer/types';

const FROM_DRAWING = 'Shape estimated from a drawing';

/** The server's fly atlas holds only the outside of the brain, so the stored brain with its areas is shown. */
const FLY_ATLAS_WITHOUT_AREAS = 'cc15ae09-ba32-4596-aa8a-0f94d1fee82b';

const view = (
  azimuth: number,
  elevation: number,
  tint: string,
  solid?: Pick<IAtlasPresentation, 'isSolid'>
): IAtlasPresentation => ({
  up: [0, 1, 0],
  front: [0, 0, 1],
  smoothing: 1,
  azimuth,
  elevation,
  tint,
  ...solid,
});

const STORED_BRAINS: Partial<Record<string, IStoredBrain>> = {
  [SPECIES_TAXONOMY_IDS.DROSOPHILA_MELANOGASTER]: {
    file: '/images/species-brains/drosophila-melanogaster.brain',
    label: 'FlyEM Male CNS (Janelia), CC BY 4.0',
    presentation: view(14, 12, '#F0D2B8'),
  },
  [SPECIES_TAXONOMY_IDS.FELIS_CATUS]: {
    file: '/images/species-brains/felis-catus.brain',
    label: 'CATLAS cat brain atlas (Stolzberg et al., 2017)',
    presentation: view(58, 24, '#EDB9B0'),
  },
  [SPECIES_TAXONOMY_IDS.AQUARANA_CATESBEIANA]: {
    file: '/images/species-brains/aquarana-catesbeiana.brain',
    label: FROM_DRAWING,
    presentation: view(66, 46, '#E9C6B4', { isSolid: true }),
  },
  [SPECIES_TAXONOMY_IDS.XENOPUS_LAEVIS]: {
    file: '/images/species-brains/xenopus-laevis.brain',
    label: 'Micro-CT (Laznovsky et al., 2024), areas estimated',
    presentation: view(66, 46, '#E9C6B4', { isSolid: true }),
  },
  [SPECIES_TAXONOMY_IDS.LOLIGO_PEALEII]: {
    file: '/images/species-brains/loligo-pealeii.brain',
    label: FROM_DRAWING,
    presentation: view(18, 48, '#F0D2B8', { isSolid: true }),
  },
  [SPECIES_TAXONOMY_IDS.CRICETULUS_GRISEUS]: {
    file: '/images/species-brains/cricetulus-griseus.brain',
    label: FROM_DRAWING,
    presentation: view(58, 30, '#EDB9B0'),
  },
};

export function brainOriginOf(hierarchy?: {
  atlasId?: string;
  species: { taxonomyId: string };
}): TBrainOrigin | null {
  if (!hierarchy) return null;
  const { atlasId, species } = hierarchy;
  if (atlasId && atlasId !== FLY_ATLAS_WITHOUT_AREAS) return { atlasId };
  const stored = STORED_BRAINS[species.taxonomyId];
  return stored ? { stored } : null;
}

const atlasFiles = (name: string): IAtlasFiles => ({
  full: `/images/species-brains/${name}.brain`,
  preview: `/images/species-brains/${name}-preview.brain`,
  card: `/images/species-brains/${name}-card.brain`,
});

const ATLAS_FILES: Partial<Record<string, IAtlasFiles>> = {
  'd2fe7b47-257c-4068-9d15-ed12fd7d0510': {
    ...atlasFiles('mus-musculus'),
    cells: {
      'eb1167b3-67a9-4378-bc65-c1e582e2e662': '/images/species-brains/mus-musculus-997.cells',
      '5c60bf3e-5335-4971-a8ec-6597292452b2': '/images/species-brains/mus-musculus-567.cells',
    },
  },
  'c053fe44-dcc3-4c35-9c0e-6cca6edde56d': atlasFiles('homo-sapiens'),
  'd604b2e4-17f7-42ca-b67d-5fb11d453caf': atlasFiles('rattus-norvegicus'),
};

export const atlasFilesOf = (atlasId?: string): IAtlasFiles | null =>
  ATLAS_FILES[atlasId ?? ''] ?? null;
