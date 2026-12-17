/** The Learn page's sections and its Dev settings' options. */

import {
  ArticlesIcon,
  ConferencesIcon,
  FeaturesIcon,
  FreeCoursesIcon,
  GlossaryIcon,
  LecturesIcon,
  LiteratureIcon,
  ShowcasesIcon,
  StandardIcon,
  TeachIcon,
  TutorialsIcon,
  WalkthroughsIcon,
} from '@/features/learn/components/icons';

/** Every tile, in order: those with a section, and those still to come. */
export const CATEGORIES = [
  { key: 'free', label: 'Courses', Icon: FreeCoursesIcon },
  { key: 'glossary', label: 'Glossary', Icon: GlossaryIcon },
  { key: 'teach', label: 'Teach', Icon: TeachIcon },
  { key: 'tutorials', label: 'Tutorials', Icon: TutorialsIcon },
  { key: 'walkthroughs', label: 'Walk\u00ADthroughs', Icon: WalkthroughsIcon },
  { key: 'standard', label: 'Data & Workflows Standard', Icon: StandardIcon },
  { key: 'features', label: 'Features', Icon: FeaturesIcon },
  { key: 'lectures', label: 'Lectures', Icon: LecturesIcon },
  { key: 'literature', label: 'Literature', Icon: LiteratureIcon },
  { key: 'articles', label: 'Articles', Icon: ArticlesIcon },
  { key: 'conferences', label: 'Conferences & Workshops', Icon: ConferencesIcon },
  { key: 'showcases', label: 'Showcases', Icon: ShowcasesIcon },
];

/** The sections there is something in so far; the rest are greyed out. */
export const LEARN_SECTIONS = [
  'free',
  'teach',
  'glossary',
  'tutorials',
  'walkthroughs',
  'lectures',
  'literature',
  'articles',
  'conferences',
  'standard',
] as const;

/** The sections everyone sees; the rest only with the `learn` flag on (the courses, and those still being tried). */
export const OPEN_SECTIONS: readonly string[] = ['glossary', 'tutorials', 'walkthroughs'];

/** Short names for a phone's small hexagons; the full one is each one's title. */
export const SECTION_SHORT_NAMES: Record<string, string> = {
  free: 'Courses',
  standard: 'Standard',
  conferences: 'Events',
};

export const TILE_DESIGNS = [
  'Current',
  'Gradient glow',
  'Icon badge',
  'Bento',
  'Keycap',
  'Watermark',
] as const;

/**
 * How the selected card on the left is drawn, over whatever the look does; the first leaves it to
 * the look. learn.css styles them by the page's data-selected. TEMPORARY.
 */
export const SELECTED_STYLES = [
  'As the look',
  'Navy fill',
  'Accent bar',
  'Blue glow',
  'Lifted',
  'Gradient',
] as const;

export const SELECTED_SLUGS = ['look', 'navy', 'bar', 'glow', 'lift', 'gradient'] as const;

/** The Dev settings held in the URL: what each is with nothing there — so what the menu marks as its default. */
export const DEV_DEFAULTS = {
  tiles: 0,
  outerBox: false,
  listBox: true,
  bigCards: true,
  selected: 5,
  callout: 1,
};

/** The OBI Standard section's two halves. */
export const StandardHalf = { Data: 'data', Workflows: 'workflows' } as const;
