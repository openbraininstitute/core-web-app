import { mediaPathUrl } from '@/features/media/helpers';

/**
 * The subjects shown on the landing's tiles, each with its icon, as in the supplied Icons_V2.pdf (in its order). Icons
 * cut from the PDF onto a see-through ground (public/media/website/landing/icons).
 */
const SUBJECT_WORDS = [
  'Explore',
  'Build',
  'Simulate',
  'Analyze',
  'Brain Regions',
  'Morphologies',
  'Traces',
  'Flywire',
  'Workflows',
  'Spines',
  'Ion Channels',
  'Notebooks',
  'Multi-Species',
  'Electron Microscopy',
  'Skeletonization',
] as const;

/** Labels changed since the artwork was cut: the supplied icon's own filename. */
const ICON_FILES: Partial<Record<(typeof SUBJECT_WORDS)[number], string>> = {
  Analyze: 'analyse',
  'Electron Microscopy': 'em-microscopy',
};

export const LANDING_SUBJECTS: ReadonlyArray<{ word: string; icon: string }> = SUBJECT_WORDS.map(
  (word) => ({
    word,
    // Retain the supplied artwork's filename while displaying the requested label.
    icon: mediaPathUrl(
      `/media/website/landing/icons/${ICON_FILES[word] ?? word.toLowerCase().replace(/ /g, '-')}.png`
    ),
  })
);
