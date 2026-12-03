'use client';

import dynamic from 'next/dynamic';

import { PaneSpinner, StackedPanes } from '@/features/spike-viewer/spike-statistics/stacked-panes';
import { StackedSplit } from '@/features/spike-viewer/types';

import { useInputMesh } from '../hooks';

import type { ReactNode } from 'react';

const EmCellMeshViewerCard = dynamic(
  () => import('@/features/entities/em-cell-mesh/detail-view').then((m) => m.EmCellMeshViewerCard),
  { ssr: false, loading: () => <PaneSpinner /> }
);

/** A skeletonized morphology without spines: the EM mesh it was skeletonized from over its card, else its card alone. */
export function InputMeshPanes({
  meshId,
  entityCard,
}: {
  meshId: string | null;
  entityCard: ReactNode;
}) {
  const { mesh, missing } = useInputMesh(meshId);
  if (missing) return entityCard;
  return (
    <StackedPanes
      split={StackedSplit.Isolated}
      top={{
        title: 'EM mesh',
        keepsSize: true,
        boxClassName: 'overflow-hidden',
        content: mesh ? (
          <EmCellMeshViewerCard
            className="h-full min-h-0 rounded-none border-0"
            entity={mesh}
            asset={mesh.asset}
          />
        ) : (
          <PaneSpinner />
        ),
      }}
      bottom={{ title: 'Morphology', boxClassName: 'overflow-y-auto p-3', content: entityCard }}
    />
  );
}
