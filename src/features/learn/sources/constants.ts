/** The outside sections' sources, credited on their cards, and what each says with nothing in it. */

import { match } from 'ts-pattern';

import type { TFeedSource } from '@/features/learn/sources/components/feeds';

/** Each outside section's source, credited on its cards. */
export const FEED_SOURCES: Record<
  'lectures' | 'conferences' | 'articles' | 'literature',
  TFeedSource
> = {
  lectures: {
    name: 'World Wide Neuro',
    href: 'https://www.world-wide.org/comp-neuro/seminars?timing=past&hasVideo=true',
    note: 'Recorded computational neuroscience talks, listed and hosted by World Wide Neuro, the open seminar series for neuroscience. All credit to the speakers and the organisers of each series.',
  },
  conferences: {
    name: 'World Wide Neuro',
    href: 'https://www.world-wide.org/comp-neuro/conferences',
    note: 'Upcoming meetings, from World Wide Neuro’s computational neuroscience calendar and the organisers’ own announcements. Check dates with the organisers before booking.',
  },
  articles: {
    name: 'The Transmitter',
    href: 'https://www.thetransmitter.org/',
    note: 'The latest from The Transmitter, the neuroscience news and analysis site, from its public feed. All credit to its writers and editors.',
  },
  literature: {
    name: 'Europe PMC',
    href: 'https://europepmc.org/',
    note: 'Papers from Europe PMC, the open archive of life-sciences literature, searched as you type: a topic searches titles and abstracts; words typed also find authors.',
  },
};

/** The literature's source when Europe PMC cannot be reached. */
export const OPENALEX: TFeedSource = {
  name: 'OpenAlex',
  href: 'https://openalex.org/',
  note: 'Papers from OpenAlex, the free and open index of the world’s research, searched as you type (Europe PMC, the usual source, could not be reached).',
};

/** What an outside section says with nothing in it. */
export const FEED_EMPTY: Record<
  keyof typeof FEED_SOURCES,
  (paper: 'loading' | 'done' | 'failed') => string
> = {
  lectures: () => 'No talks match.',
  conferences: () => 'No upcoming conferences or workshops could be loaded.',
  articles: () => 'No articles to show.',
  literature: (state) =>
    match(state)
      .with('loading', () => 'Searching…')
      .with('failed', () => 'Neither Europe PMC nor OpenAlex could be reached.')
      .with('done', () => 'No papers match.')
      .exhaustive(),
};

/** Which of World Wide Neuro's talks the Lectures list shows. */
export const TalkTiming = { Recorded: 'recorded', Upcoming: 'upcoming' } as const;
