'use client';

import { useQueryClient } from '@tanstack/react-query';

import { useAppNotification } from '@/components/notification';
import {
  resolveSpeciesAtlasPreview,
  type SpeciesRuntimeHierarchy,
  speciesAtlasCardTestId,
} from '@/features/brain-atlas-viewer/all-species/helpers';
import { SpeciesAtlasPreview } from '@/features/brain-atlas-viewer/all-species/species-atlas-preview';
import { ATLAS_3D_VIEWER_ERROR_MESSAGE_KEY } from '@/features/brain-atlas-viewer/brain-atlas-viewer-gltf/constants';
import { brainPackQuery } from '@/features/brain-atlas-viewer/hooks/use-brain-pack';
import { atlasFilesOf, storedBrainOf } from '@/features/brain-atlas-viewer/stored-brains';
import { useWorkspaceHierarchyRegistry } from '@/features/brain-region-hierarchy/hooks';
import { cn } from '@/utils/css-class';

import type { KeyboardEvent, MouseEvent } from 'react';

type AllSpeciesAtlasCardProps = {
  hierarchy: SpeciesRuntimeHierarchy;
};

function isPreviewTarget(target: EventTarget | null) {
  return target instanceof Element && !!target.closest('[data-species-atlas-preview]');
}

export function AllSpeciesAtlasCard({ hierarchy }: AllSpeciesAtlasCardProps) {
  const { species } = hierarchy;
  const preview = resolveSpeciesAtlasPreview(hierarchy);
  const { changeBulkStoreHierarchySpecies } = useWorkspaceHierarchyRegistry();
  const notifier = useAppNotification();

  const queryClient = useQueryClient();

  if (!preview) return null;

  const prepareBrain = () => {
    const file = storedBrainOf(hierarchy)?.file ?? atlasFilesOf(hierarchy.atlasId)?.full;
    if (file) void queryClient.prefetchQuery(brainPackQuery(file));
  };

  const handleSelectSpecies = () => {
    changeBulkStoreHierarchySpecies(hierarchy.id);
    notifier.destroy(ATLAS_3D_VIEWER_ERROR_MESSAGE_KEY);
  };

  const handleCardClick = (event: MouseEvent<HTMLElement>) => {
    if (isPreviewTarget(event.target)) return;
    handleSelectSpecies();
  };

  const handleCardKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    if (isPreviewTarget(event.target)) return;
    event.preventDefault();
    handleSelectSpecies();
  };

  return (
    <article
      data-testid={speciesAtlasCardTestId(species.name)}
      id={speciesAtlasCardTestId(species.name)}
      onPointerEnter={prepareBrain}
      onFocus={prepareBrain}
      onClick={handleCardClick}
      onKeyDown={handleCardKeyDown}
      className={cn(
        'flex min-h-0 min-w-0 cursor-pointer flex-col rounded-2xl bg-white p-1.5 shadow-sm outline-none',
        'transition-colors hover:bg-gray-100'
      )}
    >
      <div data-species-atlas-preview className="min-h-0 flex-1 cursor-default">
        <SpeciesAtlasPreview
          hierarchyId={hierarchy.id}
          preview={preview}
          speciesName={species.name}
        />
      </div>

      <div className="@container min-w-0 px-2 pt-1.5 pb-1">
        <div className="flex flex-wrap items-center gap-x-2">
          <h3 className="shrink-0 text-base leading-tight font-semibold text-primary-9 @xs:text-lg">
            {species.displayName}
          </h3>
          <span
            aria-hidden
            className={cn(
              'relative h-px min-w-3 flex-1 bg-primary-9/20',
              'before:absolute before:top-1/2 before:left-0 before:size-1.5 before:-translate-y-1/2 before:rounded-full before:bg-primary-6'
            )}
          />
          <p className="max-w-full truncate font-serif text-sm leading-tight text-primary-7 italic @xs:text-base">
            {species.name}
          </p>
        </div>
      </div>
    </article>
  );
}
