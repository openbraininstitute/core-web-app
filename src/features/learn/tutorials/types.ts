import type { TTutorialCategory } from '@/features/learn/tutorials/constants';

/** One tutorial video, as its Markdown file gives it. */
export type TTutorial = {
  /** The file's name, and the tutorial's address on the project home (`tutorials/<slug>`). */
  slug: string;
  title: string;
  category: TTutorialCategory | null;
  /** The poster's path under `public/`. */
  posterImage: string;
  /** The video's address. */
  url: string;
};
