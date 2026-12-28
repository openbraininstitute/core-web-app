'use client';

import { useQueryClient } from '@tanstack/react-query';
import { type MouseEvent, useRef } from 'react';

import { useAppNotification } from '@/components/notification';
import { SPECIES_CARD_CLASS } from '@/features/brain-atlas-viewer/all-species/constants';
import {
  resolveSpeciesAtlasPreview,
  speciesAtlasCardTestId,
  type TSpeciesRuntimeHierarchy,
} from '@/features/brain-atlas-viewer/all-species/helpers';
import { SpeciesAtlasPreview } from '@/features/brain-atlas-viewer/all-species/species-atlas-preview';
import { ATLAS_3D_VIEWER_ERROR_MESSAGE_KEY } from '@/features/brain-atlas-viewer/brain-atlas-viewer-gltf/constants';
import { CLICK_PX } from '@/features/brain-atlas-viewer/constants';
import { brainPackQuery } from '@/features/brain-atlas-viewer/hooks/use-brain-pack';
import { atlasFilesOf, brainOriginOf } from '@/features/brain-atlas-viewer/stored-brains';
import { useWorkspaceHierarchyRegistry } from '@/features/brain-region-hierarchy/hooks';
import { Button } from '@/ui/molecules/button';
import { cn } from '@/utils/css-class';

type TAllSpeciesAtlasCardProps = {
  hierarchy: TSpeciesRuntimeHierarchy;
};

export function AllSpeciesAtlasCard({ hierarchy }: TAllSpeciesAtlasCardProps) {
  const { species } = hierarchy;
  const preview = resolveSpeciesAtlasPreview(hierarchy);
  const { changeBulkStoreHierarchySpecies } = useWorkspaceHierarchyRegistry();
  const notifier = useAppNotification();

  const queryClient = useQueryClient();
  const pressedAt = useRef({ x: 0, y: 0 });

  if (!preview) return null;

  const prepareBrain = () => {
    const file = brainOriginOf(hierarchy)?.stored?.file ?? atlasFilesOf(hierarchy.atlasId)?.full;
    if (file) void queryClient.prefetchQuery(brainPackQuery(file));
  };

  const handleSelectSpecies = () => {
    changeBulkStoreHierarchySpecies(hierarchy.id);
    notifier.destroy(ATLAS_3D_VIEWER_ERROR_MESSAGE_KEY);
  };

  const openUnlessTurned = ({ clientX, clientY }: MouseEvent) => {
    const { x, y } = pressedAt.current;
    if (Math.hypot(clientX - x, clientY - y) <= CLICK_PX) handleSelectSpecies();
  };

  return (
    <article
      data-testid={speciesAtlasCardTestId(species.name)}
      id={speciesAtlasCardTestId(species.name)}
      onPointerEnter={prepareBrain}
      onFocus={prepareBrain}
      className={cn(
        SPECIES_CARD_CLASS,
        'transition-colors hover:bg-gray-100 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary-8'
      )}
    >
      <div
        role="presentation"
        onPointerDownCapture={({ clientX: x, clientY: y }) => {
          pressedAt.current = { x, y };
        }}
        onClick={openUnlessTurned}
        className="min-h-0 flex-1 cursor-pointer [&_canvas]:cursor-pointer!"
      >
        <SpeciesAtlasPreview
          hierarchyId={hierarchy.id}
          preview={preview}
          speciesName={species.name}
        />
      </div>

      <div className="relative min-w-0 px-2 pt-2 pb-1">
        <h3 className="flex">
          <Button
            variant="icon"
            onClick={handleSelectSpecies}
            className="block h-auto min-w-0 shrink truncate p-0 text-base leading-snug font-semibold text-primary-9 after:absolute after:inset-0 focus-visible:ring-0"
          >
            {species.displayName}
          </Button>
        </h3>
        <p className="truncate text-xs font-light text-neutral-4">{species.name}</p>
      </div>
    </article>
  );
}
