'use client';

import { useQueryErrorResetBoundary } from '@tanstack/react-query';
import { useAtomValue } from 'jotai';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { match, P } from 'ts-pattern';

import { Loader } from '@/components/loader';
import { config } from '@/config';
import { BrainUnavailable } from '@/features/brain-atlas-viewer/components/brain-unavailable';
import { useBrainBackground } from '@/features/brain-atlas-viewer/hooks/use-brain-background';
import { MiniBrainAtlasViewerGltf } from '@/features/brain-atlas-viewer/mini-brain-atlas-viewer-gltf';
import { brainOriginOf } from '@/features/brain-atlas-viewer/stored-brains';
import { useAtlasViewer } from '@/features/brain-atlas-viewer/use-atlas-viewer';
import { BrainRegionHierarchy } from '@/features/brain-region-hierarchy';
import { LockedRegionField } from '@/features/brain-region-hierarchy/components/region-field';
import {
  speciesSelectionModeAtom,
  useBrainRegionRootHierarchyQuery,
} from '@/features/brain-region-hierarchy/context';
import { orderHierarchiesBySpeciesDisplayNames } from '@/features/brain-region-hierarchy/helpers';
import {
  useHierarchyRuntimeMetadataQuery,
  useParentHierarchies,
} from '@/features/brain-region-hierarchy/hooks/use-brain-region-species';
import { SPECIES_IMAGE_MAP, SpeciesSelectionMode } from '@/features/brain-region-hierarchy/types';
import { CARD_EDGE_CLASS } from '@/features/data-grid/react/molecules-theme';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/ui/molecules/tooltip';
import { AtlasMorph } from '@/ui/segments/explore/atlas';
import { cn } from '@/utils/css-class';
import { logError } from '@/utils/logger';

import type { CSSProperties, PointerEvent, ReactNode } from 'react';
import type { TSpeciesRuntimeHierarchy } from '@/features/brain-atlas-viewer/all-species/helpers';

/** The card holding the atlas and the selector under it, edged like the entity selector. */
const CARD_CLASS = cn('mx-1 mb-1 flex shrink-0 flex-col rounded-3xl', CARD_EDGE_CLASS);
const UNFOLDS = 'transition-[flex-grow] duration-300 ease-out-expo motion-reduce:transition-none';
const FIELDS_CLASS =
  'flex min-h-0 grow flex-col gap-2 rounded-b-3xl bg-white p-2 first:rounded-t-3xl';
const ATLAS_BOX_CLASS =
  'relative h-40 shrink-0 overflow-hidden rounded-t-3xl [@media(max-height:760px)]:h-28';

/** Back to the big atlas, with the same query. */
function AtlasExpandLink({ href }: { href: string }) {
  return (
    <Tooltip delayDuration={300}>
      <TooltipTrigger asChild>
        <Link
          href={href}
          data-testid="mini-atlas-open"
          aria-label="Open the 3D atlas"
          className="focus-visible:ring-primary-6 absolute top-2 left-2 z-20 flex size-8 items-center justify-center rounded-full bg-primary-10/50 outline-none transition-[background-color,transform] duration-150 ease-out hover:bg-primary-10/70 focus-visible:ring-2 active:scale-[0.94]"
        >
          <Image src="/images/svg/atlas-expand.svg" alt="" width={14} height={14} />
        </Link>
      </TooltipTrigger>
      <TooltipContent side="right" sideOffset={6}>
        Open the 3D atlas
      </TooltipContent>
    </Tooltip>
  );
}

/**
 * One species' whole brain, fading in once drawn. Its canvas is two slots wide, so the
 * brain can turn without being cut off at its slot, and clears to black blended as
 * `screen`: black adds nothing, so overlapping canvases show the navy and each other.
 */
function SpeciesBrain({
  hierarchy,
  style,
  isActive,
}: {
  hierarchy: TSpeciesRuntimeHierarchy;
  style: CSSProperties;
  isActive: boolean;
}) {
  const {
    result: { root },
  } = useBrainRegionRootHierarchyQuery({ hId: hierarchy.id });
  const [isDrawing, setIsDrawing] = useState(true);
  const origin = brainOriginOf(hierarchy);
  if (!root || !origin) return null;
  return (
    <div
      style={style}
      title={isActive ? hierarchy.species.displayName : undefined}
      className={cn(
        'absolute inset-y-0 mix-blend-screen',
        isActive ? 'z-10' : 'pointer-events-none'
      )}
    >
      <MiniBrainAtlasViewerGltf
        origin={origin}
        root={root}
        onLoading={setIsDrawing}
        backgroundColor="#000000"
        className={cn('transition-opacity duration-300', isDrawing ? 'opacity-0' : 'opacity-100')}
      />
    </div>
  );
}

/** These species' brains in a row. Their canvases overlap, so the brain under the pointer takes the drag. */
function BrainsInARow({ hierarchies }: { hierarchies: TSpeciesRuntimeHierarchy[] }) {
  const [active, setActive] = useState(0);
  const slot = 100 / Math.max(hierarchies.length, 1);

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    // a drag keeps its brain until it ends
    if (event.buttons) return;
    const box = event.currentTarget.getBoundingClientRect();
    const at = Math.floor(((event.clientX - box.left) / box.width) * hierarchies.length);
    setActive(Math.min(Math.max(at, 0), hierarchies.length - 1));
  };

  return (
    <div
      className={cn('absolute inset-y-0', hierarchies.length > 2 ? 'inset-x-0' : 'inset-x-5')}
      onPointerMove={onPointerMove}
    >
      {hierarchies.map((hierarchy, i) => (
        <SpeciesBrain
          key={hierarchy.id}
          hierarchy={hierarchy}
          isActive={i === active}
          style={{ width: `${2 * slot}%`, left: `${(i - 0.5) * slot}%` }}
        />
      ))}
    </div>
  );
}

/** The region's brain beside the data table, with `children` and the brain region field under it. */
export function MiniAtlas({
  children,
  isChoosingRegion = false,
  onChoosingRegionChange,
}: {
  children?: ReactNode;
  /** The card fills the menu, with the brain regions unfolded in it. */
  isChoosingRegion?: boolean;
  onChoosingRegionChange?: (isChoosing: boolean) => void;
}) {
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const { reset: resetQueries } = useQueryErrorResetBoundary();
  const { viewer, error: viewerError } = useAtlasViewer();
  const { settings: background } = useBrainBackground();
  const { virtualLabId, projectId } = useWorkspace();
  const searchParams = useSearchParams();
  const isAllSpeciesMode = useAtomValue(speciesSelectionModeAtom) === SpeciesSelectionMode.All;
  const {
    result: { workspaceHierarchyId },
  } = useBrainRegionRootHierarchyQuery();
  const { runtimeHierarchies, runtimeHierarchyById } = useHierarchyRuntimeMetadataQuery();

  const hierarchyMeta = runtimeHierarchyById.get(workspaceHierarchyId);
  const taxonomyId = hierarchyMeta?.species.taxonomyId;
  const speciesImage = taxonomyId ? SPECIES_IMAGE_MAP[taxonomyId] : undefined;
  const hasAtlas = !!brainOriginOf(hierarchyMeta);
  const parents = useParentHierarchies(taxonomyId);
  const inARow = isAllSpeciesMode
    ? orderHierarchiesBySpeciesDisplayNames(runtimeHierarchies).filter((h) => h.atlasId)
    : parents;

  useEffect(() => {
    if (viewerError) logError('Failed to load the 3D brain atlas viewer', viewerError);
  }, [viewerError]);

  const query = searchParams.toString();
  const atlasHref = `${config.ROOT_ROUTE}/${virtualLabId}/${projectId}/data${query ? `?${query}` : ''}`;

  const picture = speciesImage && (
    <Image
      src={speciesImage}
      alt={hierarchyMeta?.species.name ?? 'Species'}
      fill
      sizes="300px"
      className="bg-primary-9 object-contain p-3"
    />
  );
  const standIn = picture ?? <BrainUnavailable className="text-(--brain-ink)" />;

  const brain = match({ isAllSpeciesMode, hasAtlas, speciesImage, hasRow: inARow.length > 0 })
    .with(
      { isAllSpeciesMode: true },
      { hasAtlas: false, speciesImage: P.nullish, hasRow: true },
      () => (
        <div
          id="mini-atlas-all"
          data-testid="mini-atlas-all"
          className={cn(ATLAS_BOX_CLASS, 'bg-primary-9 isolate')}
        >
          <ErrorBoundary fallback={<BrainUnavailable className="text-white" />}>
            <BrainsInARow key={workspaceHierarchyId} hierarchies={inARow} />
          </ErrorBoundary>
          <AtlasExpandLink href={atlasHref} />
        </div>
      )
    )
    .with({ hasAtlas: false, speciesImage: P.nullish }, () => null)
    .otherwise(() => (
      <AtlasMorph>
        <div
          id="mini-atlas"
          data-testid="mini-atlas"
          role="presentation"
          onMouseDown={(event) => {
            if (isChoosingRegion) event.preventDefault();
          }}
          className={cn(background.surface, ATLAS_BOX_CLASS, 'group bg-(--brain-backdrop)')}
        >
          {/* the picture stands in for a viewer that failed to load or to draw */}
          {hasAtlas && !viewerError ? (
            <ErrorBoundary
              resetKeys={[workspaceHierarchyId]}
              onReset={resetQueries}
              fallback={standIn}
              onError={(error) => logError('Failed to show the mini 3D brain atlas', error)}
            >
              <div className="absolute inset-0 cursor-grab active:cursor-grabbing">
                {viewer && (
                  <viewer.BrainAtlasViewerGltf
                    compact
                    previewId={previewId}
                    className="h-full w-full"
                    onLoading={setIsLoading}
                  />
                )}
              </div>
              {isLoading && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <Loader className="text-neutral-3" />
                </div>
              )}
              <span className="pointer-events-none absolute right-3 bottom-2 text-xs text-(--brain-ink)/60 opacity-0 transition-opacity duration-150 group-hover:opacity-100">
                Drag to rotate
              </span>
            </ErrorBoundary>
          ) : (
            standIn
          )}
          <AtlasExpandLink href={atlasHref} />
        </div>
      </AtlasMorph>
    ));

  return (
    <div className={cn(CARD_CLASS, UNFOLDS, isChoosingRegion && 'min-h-0 shrink grow')}>
      {brain}
      <div className={FIELDS_CLASS}>
        {children}
        {isAllSpeciesMode ? (
          <LockedRegionField note="Choose a species first" />
        ) : (
          <BrainRegionHierarchy
            isUnfolding
            onPreview={setPreviewId}
            onOpenChange={onChoosingRegionChange}
          />
        )}
      </div>
    </div>
  );
}
