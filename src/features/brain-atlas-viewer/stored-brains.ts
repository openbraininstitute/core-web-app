import { SPECIES_TAXONOMY_IDS } from '@/features/brain-region-hierarchy/types';

import type { IAtlasPresentation, IStoredBrain } from '@/features/brain-atlas-viewer/types';

const FROM_DRAWING = 'Shape estimated from a drawing';

const view = (
  azimuth: number,
  elevation: number,
  tint: string,
  solid?: Pick<IAtlasPresentation, 'isSolid' | 'zoom'>
): IAtlasPresentation => ({
  up: [0, 1, 0],
  front: [0, 0, 1],
  smoothing: 1,
  azimuth,
  elevation,
  tint,
  ...solid,
});

const STORED_BRAINS: Record<string, IStoredBrain> = {
  [SPECIES_TAXONOMY_IDS.FELIS_CATUS]: {
    file: '/images/species-brains/felis-catus.brain',
    label: 'CATLAS cat brain atlas (Stolzberg et al., 2017)',
    presentation: view(58, 24, '#EDB9B0'),
  },
  [SPECIES_TAXONOMY_IDS.AQUARANA_CATESBEIANA]: {
    file: '/images/species-brains/aquarana-catesbeiana.brain',
    label: FROM_DRAWING,
    presentation: view(66, 46, '#E9C6B4', { isSolid: true, zoom: 1.02 }),
  },
  [SPECIES_TAXONOMY_IDS.XENOPUS_LAEVIS]: {
    file: '/images/species-brains/xenopus-laevis.brain',
    label: 'Micro-CT (Laznovsky et al., 2024), areas estimated',
    presentation: view(66, 46, '#E9C6B4', { isSolid: true, zoom: 1.02 }),
  },
  [SPECIES_TAXONOMY_IDS.LOLIGO_PEALEII]: {
    file: '/images/species-brains/loligo-pealeii.brain',
    label: FROM_DRAWING,
    presentation: view(18, 48, '#F0D2B8', { isSolid: true, zoom: 0.95 }),
  },
  [SPECIES_TAXONOMY_IDS.CRICETULUS_GRISEUS]: {
    file: '/images/species-brains/cricetulus-griseus.brain',
    label: FROM_DRAWING,
    presentation: view(58, 30, '#EDB9B0'),
  },
};

/** The brain kept in the app for a species, until the server has an atlas for it. */
export const storedBrainOf = (hierarchy?: {
  atlasId?: string;
  species: { taxonomyId: string };
}): IStoredBrain | null =>
  (hierarchy && !hierarchy.atlasId && STORED_BRAINS[hierarchy.species.taxonomyId]) || null;
