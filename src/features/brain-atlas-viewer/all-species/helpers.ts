import { kebabCase } from 'es-toolkit/compat';

import { brainOriginOf } from '@/features/brain-atlas-viewer/stored-brains';
import { SPECIES_IMAGE_MAP } from '@/features/brain-region-hierarchy/types';

import type { TBrainOrigin } from '@/features/brain-atlas-viewer/types';
import type { IHierarchyWithSpecies } from '@/features/brain-region-hierarchy/types';

export type TSpeciesRuntimeHierarchy = IHierarchyWithSpecies & {
  atlasId?: string;
};

export function speciesAtlasCardTestId(scientificName: string): string {
  return `all-species-atlas-card__${kebabCase(scientificName)}`;
}

export const AtlasKindDict = {
  Atlas: 'atlas',
  Image: 'image',
} as const;

export type TSpeciesAtlasPreviewSource =
  | {
      kind: typeof AtlasKindDict.Atlas;
      origin: TBrainOrigin;
      fallbackImageSrc?: string;
    }
  | { kind: typeof AtlasKindDict.Image; imageSrc: string };

export function resolveSpeciesAtlasPreview(
  hierarchy: TSpeciesRuntimeHierarchy
): TSpeciesAtlasPreviewSource | null {
  const fallbackImageSrc = SPECIES_IMAGE_MAP[hierarchy.species.taxonomyId];

  const origin = brainOriginOf(hierarchy);

  if (origin) {
    return {
      kind: AtlasKindDict.Atlas,
      origin,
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
  preview: TSpeciesAtlasPreviewSource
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
