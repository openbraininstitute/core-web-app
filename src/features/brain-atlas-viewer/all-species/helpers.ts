import { kebabCase } from 'es-toolkit/compat';

import { storedBrainOf } from '@/features/brain-atlas-viewer/stored-brains';
import { SPECIES_IMAGE_MAP } from '@/features/brain-region-hierarchy/types';

import type { IStoredBrain } from '@/features/brain-atlas-viewer/types';
import type { IHierarchyWithSpecies } from '@/features/brain-region-hierarchy/types';

export type SpeciesRuntimeHierarchy = IHierarchyWithSpecies & {
  atlasId?: string;
};

export function speciesAtlasCardTestId(scientificName: string): string {
  return `all-species-atlas-card__${kebabCase(scientificName)}`;
}

export const AtlasKindDict = {
  Atlas: 'atlas',
  Image: 'image',
} as const;

export type AtlasKind = (typeof AtlasKindDict)[keyof typeof AtlasKindDict];

export type SpeciesAtlasPreviewSource =
  | {
      kind: typeof AtlasKindDict.Atlas;
      atlasId?: string;
      stored: IStoredBrain | null;
      fallbackImageSrc?: string;
    }
  | { kind: typeof AtlasKindDict.Image; imageSrc: string };

export function resolveSpeciesAtlasPreview(
  hierarchy: SpeciesRuntimeHierarchy
): SpeciesAtlasPreviewSource | null {
  const fallbackImageSrc = SPECIES_IMAGE_MAP[hierarchy.species.taxonomyId];

  const stored = storedBrainOf(hierarchy);

  if (hierarchy.atlasId || stored) {
    return {
      kind: AtlasKindDict.Atlas,
      atlasId: hierarchy.atlasId,
      stored,
      fallbackImageSrc,
    };
  }

  if (fallbackImageSrc) {
    return {
      kind: AtlasKindDict.Image,
      imageSrc: fallbackImageSrc,
    };
  }

  return null;
}

export function getSpeciesAtlasPlaceholderImageSrc(
  preview: SpeciesAtlasPreviewSource
): string | undefined {
  if (preview.kind === AtlasKindDict.Image) {
    return preview.imageSrc;
  }

  return preview.fallbackImageSrc;
}

const mountedPreviewHierarchyIds = new Set<string>();

export function hasMountedSpeciesAtlasPreview(hierarchyId: string) {
  return mountedPreviewHierarchyIds.has(hierarchyId);
}

export function markSpeciesAtlasPreviewMounted(hierarchyId: string) {
  mountedPreviewHierarchyIds.add(hierarchyId);
}
