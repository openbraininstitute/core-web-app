import { useCallback, useEffect, useRef } from 'react';

const PREVIEW_AFTER_MS = 320;

/** Shows a region in the brain once the choice rests on it. `regionId` is the one reached by typing or with the arrows; without it the brain goes back to the selected region. */
export function useRegionPreview({
  regionId,
  shapeless,
  onPreview,
}: {
  regionId?: string;
  shapeless: ReadonlySet<string>;
  onPreview?: (regionId: string | null) => void;
}) {
  const latest = useRef(onPreview);
  useEffect(() => {
    latest.current = onPreview;
  });
  const waiting = useRef<{ id: string; timer: ReturnType<typeof setTimeout> }>(null);

  const stopPreview = useCallback(() => {
    clearTimeout(waiting.current?.timer);
    waiting.current = null;
  }, []);

  const previewSoon = useCallback(
    (id: string) => {
      if (waiting.current?.id === id) return;
      stopPreview();
      if (shapeless.has(id)) {
        latest.current?.(null);
        return;
      }
      const timer = setTimeout(() => latest.current?.(id), PREVIEW_AFTER_MS);
      waiting.current = { id, timer };
    },
    [shapeless, stopPreview]
  );

  useEffect(() => {
    if (regionId) previewSoon(regionId);
    else latest.current?.(null);
    return stopPreview;
  }, [regionId, previewSoon, stopPreview]);

  return { previewSoon, stopPreview };
}
