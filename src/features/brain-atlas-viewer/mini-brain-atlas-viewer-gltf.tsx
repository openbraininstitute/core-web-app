'use client';

import { useRef } from 'react';

import { DetailLevel } from '@/features/brain-atlas-viewer/constants';
import { useBrainView } from '@/features/brain-atlas-viewer/hooks/use-brain-view';
import { WHEEL_ZOOMS } from '@/features/viewer-3d/wheel-zooms';
import { cn } from '@/utils/css-class';

import type { IBrainRegionHierarchy } from '@/api/entitycore/types/entities/brain-region';
import type { IStoredBrain } from '@/features/brain-atlas-viewer/types';

import styles from '@/features/brain-atlas-viewer/brain-atlas-viewer-gltf/brain-atlas-viewer-gltf.module.css';

export type TMiniBrainAtlasViewerGltfProps = {
  atlasId?: string;
  stored?: IStoredBrain | null;
  root: IBrainRegionHierarchy;
  className?: string;
  onLoading?: (loading: boolean) => void;
  cameraZoom?: number;
  backgroundColor?: string;
};

export function MiniBrainAtlasViewerGltf({
  atlasId,
  stored,
  root,
  className,
  onLoading,
  cameraZoom,
  backgroundColor,
}: TMiniBrainAtlasViewerGltfProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  useBrainView({
    containerRef,
    atlasId,
    stored,
    root,
    detail: DetailLevel.Preview,
    zoom: cameraZoom,
    background: backgroundColor,
    onLoading,
  });

  return (
    <div
      ref={containerRef}
      {...{ [WHEEL_ZOOMS]: '' }}
      className={cn(className, styles.brainAtlasViewerGltf, 'h-full w-full')}
    />
  );
}
