'use client';

import { useAtomValue } from 'jotai';
import { useEffect, ViewTransition } from 'react';
import { match, P } from 'ts-pattern';

import { Loader } from '@/components/loader';
import { useBrainBackground } from '@/features/brain-atlas-viewer/hooks/use-brain-background';
import { retryAtlasViewer, useAtlasViewer } from '@/features/brain-atlas-viewer/use-atlas-viewer';
import { speciesSelectionModeAtom } from '@/features/brain-region-hierarchy/context';
import { SpeciesSelectionMode } from '@/features/brain-region-hierarchy/types';
import { BODY_TO_EDGE_CLASS } from '@/ui/layouts/explore-inner-layout';
import { PanelState } from '@/ui/molecules/panel-state';
import { PanelStatus } from '@/ui/molecules/panel-state/constants';
import { ATLAS_ZOOM, morphAtlasOnCompositor } from '@/ui/segments/explore/atlas-morph';
import { cn } from '@/utils/css-class';
import { logError } from '@/utils/logger';

import type { ReactNode } from 'react';

/** Shared by the full atlas and the mini atlas, so navigating between them morphs one into the other. */
const ATLAS_VIEW_TRANSITION = 'data-atlas';

/** The atlas box on one side of the full/mini morph; `view` is the side it wraps. */
export function AtlasMorph({ view, children }: { view: 'full' | 'mini'; children: ReactNode }) {
  const other = view === 'full' ? 'mini' : 'full';
  return (
    <ViewTransition
      name={ATLAS_VIEW_TRANSITION}
      share="atlas-morph"
      default="none"
      onShare={(morph) =>
        morphAtlasOnCompositor(morph, { from: ATLAS_ZOOM[view], to: ATLAS_ZOOM[other] })
      }
    >
      {children}
    </ViewTransition>
  );
}

type Props = {
  children: ReactNode;
};

function AtlasLoadFailed({ error, onDark }: { error: Error; onDark: boolean }) {
  useEffect(() => logError('Failed to load the 3D brain atlas viewer', error), [error]);
  return (
    <PanelState
      className={onDark ? 'text-(--brain-ink)' : 'text-primary-9'}
      status={PanelStatus.Failed}
      title="The 3D atlas could not load."
      onRetry={retryAtlasViewer}
    />
  );
}

export function Atlas({ children }: Props) {
  const isAllSpeciesMode = useAtomValue(speciesSelectionModeAtom) === SpeciesSelectionMode.All;
  const atlas = useAtlasViewer();
  const { settings: background } = useBrainBackground();

  return (
    <AtlasMorph view="full">
      <div
        id="three-d-area"
        data-testid="three-d-area"
        className={cn(
          '3d relative h-full min-h-0 w-full min-w-0 overflow-hidden rounded-2xl [grid-area:body]',
          background.surface,
          isAllSpeciesMode ? 'bg-transparent rounded-none' : 'bg-(--brain-backdrop) p-1',
          isAllSpeciesMode && BODY_TO_EDGE_CLASS
        )}
      >
        <div
          className={cn(
            'h-full min-h-0 w-full',
            isAllSpeciesMode
              ? 'overflow-y-auto overscroll-contain secondary-scrollbar'
              : 'overflow-hidden'
          )}
        >
          {match(atlas)
            .with({ error: P.nonNullable }, ({ error }) => (
              <AtlasLoadFailed error={error} onDark={!isAllSpeciesMode} />
            ))
            .with({ viewer: P.nonNullable }, ({ viewer }) => (
              <viewer.AtlasViewer>{children}</viewer.AtlasViewer>
            ))
            .otherwise(() => (
              <div className="flex h-full w-full items-center justify-center">
                <Loader />
              </div>
            ))}
        </div>
      </div>
    </AtlasMorph>
  );
}
