'use client';

import { cn } from '@/utils/css-class';

import styles from '@/features/learn/components/learn-hexagons.module.css';

/** A tutorial as a video card shows it. */
export interface IVideo {
  key: string;
  title: string;
  /** What it is: the tutorial's category. */
  kind: string;
  /** Its picture, if it has one; the card's navy otherwise. */
  poster: string | null;
}

/**
 * A video as the Figma's "Getting started" cards draw one (AI-Trial 306:1752): its poster under a
 * navy veil, what it is by a blue dot at the top, its title at the foot; ringed while it is the one
 * playing. `small` for half a phone's width (two to a row there).
 */
export function VideoCard({
  video,
  selected,
  onPick,
  delayMs,
  small = false,
}: {
  video: IVideo;
  selected: boolean;
  onPick: () => void;
  delayMs: number;
  small?: boolean;
}) {
  return (
    <div className={styles.cardIn} style={{ animationDelay: `${delayMs}ms` }}>
      <button
        type="button"
        aria-pressed={selected}
        onClick={onPick}
        title={video.title}
        className={cn(
          styles.cardFace,
          'bg-primary-9 relative flex aspect-[246/168] w-full cursor-pointer flex-col justify-between overflow-hidden rounded-[8px] text-left',
          small ? 'p-[9px]' : 'p-[12px]'
        )}
      >
        {video.poster && (
          // biome-ignore lint/performance/noImgElement: Sanity's posters, of any size, under a veil
          <img
            src={video.poster}
            alt=""
            className="absolute inset-0 size-full object-cover"
            draggable={false}
          />
        )}
        <span className="absolute inset-0 bg-linear-to-b from-[rgba(0,39,102,0.94)] to-[rgba(0,39,102,0.72)]" />
        <span className="relative flex items-center gap-[5px]">
          <span className="bg-primary-4 size-[5px] rounded-full" />
          <span className="text-primary-2 text-[9.5px] leading-[12px]">{video.kind}</span>
        </span>
        <span
          className={cn(
            'relative font-semibold text-white',
            small ? 'line-clamp-3 text-[12.5px] leading-[15px]' : 'text-[15px] leading-[19px]'
          )}
        >
          {video.title}
        </span>
        {selected && (
          <span className="ring-primary-4 pointer-events-none absolute inset-0 rounded-[8px] ring-2 ring-inset" />
        )}
      </button>
    </div>
  );
}
