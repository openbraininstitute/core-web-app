'use client';

import { useRef } from 'react';

import { DetailLevel } from '@/features/brain-atlas-viewer/constants';
import { useBrainView } from '@/features/brain-atlas-viewer/hooks/use-brain-view';
import { WHEEL_ZOOMS } from '@/features/viewer-3d/wheel-zooms';
import { cn } from '@/utils/css-class';

import type { IBrainRegionHierarchy } from '@/api/entitycore/types/entities/brain-region';
import type { TBrainOrigin } from '@/features/brain-atlas-viewer/types';

import styles from '@/features/brain-atlas-viewer/brain-atlas-viewer-gltf/brain-atlas-viewer-gltf.module.css';

type TMiniBrainAtlasViewerGltfProps = {
  origin: TBrainOrigin;
  root: IBrainRegionHierarchy;
  className?: string;
  onLoading?: (loading: boolean) => void;
  backgroundColor?: string;
  fills?: boolean;
};

export function MiniBrainAtlasViewerGltf({
  origin,
  root,
  className,
  onLoading,
  backgroundColor,
  fills,
}: TMiniBrainAtlasViewerGltfProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const { isUnavailable } = useBrainView({
    containerRef,
    origin,
    root,
    detail: DetailLevel.Preview,
    background: backgroundColor,
    fills,
    onLoading,
  });

  if (isUnavailable) throw new Error('This browser cannot draw the 3D brain');

  return (
    <div
      ref={containerRef}
      {...{ [WHEEL_ZOOMS]: '' }}
      className={cn(className, styles.brainAtlasViewerGltf, 'h-full w-full')}
    />
  );
}
