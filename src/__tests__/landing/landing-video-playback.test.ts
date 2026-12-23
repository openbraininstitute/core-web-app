import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { createLandingPlayback } from '@/ui/segments/landing/landing-video-playback';

const models = [
  { preview: '/one-preview.mp4', video: '/one-full.mp4' },
  { preview: '/two-preview.mp4', video: '/two-full.mp4' },
];
let created: HTMLVideoElement[];
let alpha: number;
beforeEach(() => {
  created = [];
  alpha = 255;
  vi.stubGlobal(
    'requestIdleCallback',
    vi.fn((callback: IdleRequestCallback) => {
      callback({ didTimeout: false, timeRemaining: () => 10 });
      return 1;
    })
  );
  vi.stubGlobal('cancelIdleCallback', vi.fn());
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    () =>
      ({
        drawImage: vi.fn(),
        getImageData: () => ({ data: new Uint8ClampedArray([0, 0, 0, alpha]) }),
      }) as unknown as CanvasRenderingContext2D
  );
  const original = document.createElement.bind(document);
  vi.spyOn(document, 'createElement').mockImplementation((tag, options) => {
    const element = original(tag, options);
    if (tag === 'video') {
      const video = element as HTMLVideoElement;
      video.play = vi.fn().mockResolvedValue(undefined);
      video.pause = vi.fn();
      video.load = vi.fn();
      created.push(video);
    }
    return element;
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function playingVideo(playback: ReturnType<typeof createLandingPlayback>, index = 0) {
  const video = playback.update(index, true);
  if (!video) throw new Error('no video');
  Object.defineProperty(video, 'readyState', { value: 4 });
  Object.defineProperty(video, 'currentTime', { value: 0.5 });
  return video;
}

it('keeps the video while it is not yet playing', () => {
  const playback = createLandingPlayback(models, () => {});
  const video = playback.update(0, true);
  expect(video && playback.drawable(video)).toBe(false);
  expect(playback.update(0, true)).toBe(video);
});

it('loads the video with CORS so its frames can be read from the media domain', () => {
  const playback = createLandingPlayback(models, () => {});
  expect(playback.update(0, true)?.crossOrigin).toBe('anonymous');
});

it('draws the video once its frames have pixels', () => {
  const playback = createLandingPlayback(models, () => {});
  const video = playingVideo(playback);
  expect(playback.drawable(video)).toBe(true);
  expect(playback.update(0, true)).toBe(video);
});

it('lets go of the video after several blank frames in a row', () => {
  alpha = 0;
  const playback = createLandingPlayback(models, () => {});
  const video = playingVideo(playback);
  for (let read = 1; read < 5; read += 1) {
    expect(playback.drawable(video)).toBe(false);
    expect(playback.update(0, true)).toBe(video);
  }
  expect(playback.drawable(video)).toBe(false);
  expect(playback.update(0, true)).toBeNull();
  expect(created).toHaveLength(1);
});

it('keeps the film after a blank frame followed by one with pixels', () => {
  alpha = 0;
  const playback = createLandingPlayback(models, () => {});
  const video = playingVideo(playback);
  expect(playback.drawable(video)).toBe(false);
  alpha = 255;
  expect(playback.drawable(video)).toBe(true);
});

it('waits for the next model to have a frame before drawing it', () => {
  const playback = createLandingPlayback(models, () => {});
  expect(playback.drawable(playingVideo(playback))).toBe(true);
  const next = playback.update(1, true);
  if (!next) throw new Error('no video');
  expect(playback.drawable(next)).toBe(false);
  Object.defineProperty(next, 'readyState', { value: 2 });
  expect(playback.drawable(next)).toBe(true);
});
