const BLANK_READS_LIMIT = 5;

function frameHasPixels(playing: HTMLVideoElement) {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return false;
  try {
    context.drawImage(playing, 0, 0, 1, 1);
    return (context.getImageData(0, 0, 1, 1).data[3] ?? 0) > 0;
  } catch {
    return false;
  }
}

/** A single decoder for the featured model. Thumbnails remain posters.
 * No media URL is assigned until idle; switching releases the preceding download. */
export function createLandingPlayback(
  models: readonly { video?: string; preview?: string }[],
  onReady: () => void
) {
  let enabled = false;
  let disposed = false;
  let currentIndex = -1;
  let source: string | undefined;
  let video: HTMLVideoElement | null = null;
  let pending = false;
  let framesDrawable: boolean | undefined;
  let blankReads = 0;
  const probe = (playing: HTMLVideoElement) => {
    if (framesDrawable !== undefined || playing.readyState < 2 || playing.currentTime <= 0) return;
    if (frameHasPixels(playing)) {
      framesDrawable = true;
      return;
    }
    blankReads += 1;
    if (blankReads >= BLANK_READS_LIMIT) framesDrawable = false;
  };
  const enable = () => {
    if (disposed) return;
    enabled = true;
    onReady();
  };
  const idle = typeof window.requestIdleCallback === 'function';
  const timer = idle
    ? window.requestIdleCallback(enable, { timeout: 1500 })
    : window.setTimeout(enable, 800);
  const release = () => {
    if (video) {
      video.pause();
      video.removeAttribute('src');
      video.load();
    }
    video = null;
    source = undefined;
    currentIndex = -1;
    pending = false;
  };
  return {
    get(index: number) {
      return index === currentIndex ? video : null;
    },
    /** True once a frame of `playing` has been drawn onto a canvas with its pixels. */
    drawable(playing: HTMLVideoElement) {
      if (playing !== video) return false;
      probe(playing);
      return framesDrawable === true && playing.readyState >= 2;
    },
    update(index: number, visible: boolean, full = false) {
      const model = models[index];
      const url = full ? model?.video : (model?.preview ?? model?.video);
      if (!enabled || disposed || !visible || !url || framesDrawable === false) {
        release();
        return null;
      }
      if (source !== url) {
        release();
        currentIndex = index;
        source = url;
        video = document.createElement('video');
        video.crossOrigin = 'anonymous';
        video.muted = true;
        video.defaultMuted = true;
        video.setAttribute('muted', '');
        video.loop = true;
        video.playsInline = true;
        video.preload = 'none';
        video.src = url;
      }
      const playing = video;
      if (playing?.paused && !pending) {
        pending = true;
        void playing
          .play()
          .catch(() => {})
          .finally(() => {
            if (video === playing) pending = false;
          });
      }
      return video;
    },
    dispose() {
      disposed = true;
      if (idle) window.cancelIdleCallback(timer);
      else window.clearTimeout(timer);
      release();
    },
  };
}
