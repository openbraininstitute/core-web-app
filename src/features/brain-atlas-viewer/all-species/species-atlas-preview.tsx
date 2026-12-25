'use client';

import Image from 'next/image';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ErrorBoundary } from 'react-error-boundary';

import { Loader } from '@/components/loader';
import {
  AtlasKindDict,
  getSpeciesAtlasPlaceholderImageSrc,
  hasMountedSpeciesAtlasPreview,
  markSpeciesAtlasPreviewMounted,
  type SpeciesAtlasPreviewSource,
} from '@/features/brain-atlas-viewer/all-species/helpers';
import { BrainUnavailable } from '@/features/brain-atlas-viewer/components/brain-unavailable';
import { MiniBrainAtlasViewerGltf } from '@/features/brain-atlas-viewer/mini-brain-atlas-viewer-gltf';
import { useBrainRegionRootHierarchyQuery } from '@/features/brain-region-hierarchy/context';
import { cn } from '@/utils/css-class';

import type { IAppearance } from '@/features/brain-atlas-viewer/types';

type SpeciesAtlasPreviewProps = {
  hierarchyId: string;
  preview: SpeciesAtlasPreviewSource;
  speciesName: string;
  appearance?: IAppearance;
};

const IMAGE_SIZES = '(max-width: 768px) 100vw, 33vw';

const CONTENT_REVEAL =
  'transition-opacity duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none motion-reduce:duration-0';

function syncCachedImageLoaded(
  image: HTMLImageElement | null,
  setLoaded: (loaded: boolean) => void
) {
  if (image?.complete && image.naturalWidth > 0) {
    setLoaded(true);
  }
}

function SpeciesAtlasImageContent({ src, alt }: { src: string; alt: string }) {
  const [loaded, setLoaded] = useState(false);
  const imageRef = useRef<HTMLImageElement>(null);

  useLayoutEffect(() => {
    syncCachedImageLoaded(imageRef.current, setLoaded);
  }, []);

  return (
    <>
      {!loaded && (
        <div className="absolute inset-0 flex items-center justify-center">
          <Loader className="text-neutral-3" />
        </div>
      )}
      <Image
        ref={imageRef}
        src={src}
        alt={alt}
        fill
        onLoad={() => setLoaded(true)}
        className={cn(
          'object-contain p-6',
          CONTENT_REVEAL,
          loaded ? 'opacity-100 motion-reduce:opacity-100' : 'opacity-0'
        )}
        sizes={IMAGE_SIZES}
      />
    </>
  );
}

function SpeciesAtlasImage({ src, alt }: { src: string; alt: string }) {
  return <SpeciesAtlasImageContent key={src} src={src} alt={alt} />;
}

function SpeciesAtlasPlaceholder({
  imageSrc,
  alt,
  className,
}: {
  imageSrc?: string;
  alt: string;
  className?: string;
}) {
  return (
    <div className={cn('absolute inset-0', className)}>
      {imageSrc && (
        <Image
          src={imageSrc}
          alt={alt}
          fill
          className="object-contain p-6 opacity-30"
          sizes={IMAGE_SIZES}
        />
      )}
      <div className="absolute inset-0 flex items-center justify-center">
        <Loader className="text-neutral-3" />
      </div>
    </div>
  );
}

function SpeciesAtlasGltfPreview({
  hierarchyId,
  preview,
  speciesName,
  appearance,
}: {
  hierarchyId: string;
  preview: Extract<SpeciesAtlasPreviewSource, { kind: typeof AtlasKindDict.Atlas }>;
  speciesName: string;
  appearance?: IAppearance;
}) {
  const {
    result: { root },
    loading,
  } = useBrainRegionRootHierarchyQuery({ hId: hierarchyId });
  const [meshLoading, setMeshLoading] = useState(true);

  const fallback = preview.fallbackImageSrc ? (
    <SpeciesAtlasImage src={preview.fallbackImageSrc} alt={speciesName} />
  ) : (
    <BrainUnavailable className="text-white" />
  );

  if (loading || !root) {
    return <SpeciesAtlasPlaceholder imageSrc={preview.fallbackImageSrc} alt={speciesName} />;
  }

  return (
    <ErrorBoundary fallback={fallback}>
      <div className="relative h-full w-full">
        <div
          className={cn(
            'h-full w-full',
            CONTENT_REVEAL,
            meshLoading ? 'opacity-0' : 'opacity-100 motion-reduce:opacity-100'
          )}
        >
          <MiniBrainAtlasViewerGltf
            origin={preview.origin}
            root={root}
            fills
            appearance={appearance}
            onLoading={setMeshLoading}
          />
        </div>
        <SpeciesAtlasPlaceholder
          imageSrc={preview.fallbackImageSrc}
          alt={speciesName}
          className={cn(
            CONTENT_REVEAL,
            meshLoading ? 'opacity-100' : 'pointer-events-none opacity-0 motion-reduce:opacity-0'
          )}
        />
      </div>
    </ErrorBoundary>
  );
}

function AtlasPreviewContent({
  hierarchyId,
  preview,
  speciesName,
  appearance,
}: SpeciesAtlasPreviewProps) {
  if (preview.kind === AtlasKindDict.Image) {
    return <SpeciesAtlasImage src={preview.imageSrc} alt={speciesName} />;
  }

  return (
    <SpeciesAtlasGltfPreview
      hierarchyId={hierarchyId}
      preview={preview}
      speciesName={speciesName}
      appearance={appearance}
    />
  );
}

export function SpeciesAtlasPreview({
  hierarchyId,
  preview,
  speciesName,
  appearance,
}: SpeciesAtlasPreviewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isVisible, setIsVisible] = useState(() => hasMountedSpeciesAtlasPreview(hierarchyId));

  useEffect(() => {
    if (hasMountedSpeciesAtlasPreview(hierarchyId)) {
      setIsVisible(true);
      return;
    }

    const node = containerRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          markSpeciesAtlasPreviewMounted(hierarchyId);
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '120px' }
    );

    observer.observe(node);

    return () => {
      observer.disconnect();
    };
  }, [hierarchyId]);

  return (
    <div
      id="species-atlas-preview"
      data-testid="species-atlas-preview"
      ref={containerRef}
      className="relative h-full w-full overflow-hidden rounded-xl bg-primary-9"
    >
      {isVisible ? (
        <AtlasPreviewContent
          hierarchyId={hierarchyId}
          preview={preview}
          speciesName={speciesName}
          appearance={appearance}
        />
      ) : (
        <SpeciesAtlasPlaceholder
          imageSrc={getSpeciesAtlasPlaceholderImageSrc(preview)}
          alt={speciesName}
        />
      )}
    </div>
  );
}
