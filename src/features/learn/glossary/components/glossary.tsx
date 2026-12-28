import type { TGlossaryHit, TGlossaryTerm } from '@/features/learn/glossary/types';
import 'server-only';

import { ChevronLeftIcon, ChevronRightIcon } from '@/features/learn/components/icons';
import { getGlossaryTerms } from '@/features/learn/glossary/cell-types';
import { GlossaryTermLink } from '@/features/learn/glossary/components/glossary-controls';
import {
  CATEGORY_COLOURS,
  DEFAULT_GLOSSARY_TERM,
  loadGlossaryParams,
  normaliseGlossaryQuery,
  type TGlossaryCategory,
} from '@/features/learn/glossary/constants';
import { matchedRanges, searchGlossary } from '@/features/learn/glossary/search';
import { inlineParts, inlineText } from '@/features/learn/markdown';
import { cn } from '@/utils/css-class';
import { markRanges } from '@/utils/mark-ranges';

type TSearchParams = Promise<Record<string, string | string[] | undefined>>;
type TFound = Pick<TGlossaryHit, 'item' | 'matches'>;

function CategoryTag({ category }: { category: TGlossaryCategory }) {
  const [text, fill] = CATEGORY_COLOURS[category];
  return (
    <span
      className="rounded-full px-[9px] py-[2px] text-[11px] leading-[15px] font-semibold"
      style={{ color: text, background: fill }}
    >
      {category}
    </span>
  );
}

/** `text` with what the search matched in it marked. */
function Marked({
  text,
  field,
  matches,
}: {
  text: string;
  field: keyof TGlossaryTerm;
  matches: TGlossaryHit['matches'];
}) {
  const ranges = matchedRanges(matches, field, text);
  if (ranges.length === 0) return text;
  return markRanges(text, ranges).map(({ part, at, hit }) =>
    hit ? (
      <mark
        key={at}
        className="bg-primary-0 text-primary-9 rounded-[3px] shadow-[inset_0_-1.5px_0_var(--color-primary-4)]"
      >
        {part}
      </mark>
    ) : (
      <span key={at}>{part}</span>
    )
  );
}

function ResultRow({ item, matches }: TFound) {
  return (
    <li>
      <GlossaryTermLink
        id={item.id}
        row
        className="flex w-full items-center gap-[10px] rounded-[10px] px-[12px] py-[8px] text-left transition-shadow"
        currentClassName="bg-primary-1 shadow-[inset_0_0_0_1.5px_var(--color-primary-8)]"
        otherClassName="bg-white shadow-[inset_0_0_0_1px_#f0f0f0] hover:shadow-[inset_0_0_0_1px_var(--color-neutral-2)]"
      >
        <span
          className="size-[7px] shrink-0 rounded-full"
          style={{ background: CATEGORY_COLOURS[item.category][0] }}
          title={item.category}
        />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-[13.5px] leading-[19px] font-semibold text-primary-9">
            <Marked text={item.term} field="term" matches={matches} />
          </span>
          <span className="truncate text-[12px] leading-[17px] text-label">
            <Marked text={inlineText(item.body[0].split('\n')[0])} field="body" matches={matches} />
          </span>
        </span>
      </GlossaryTermLink>
    </li>
  );
}

/** The list for one search and category: A to Z under their letters, or best match first while searching. */
function ResultsList({
  terms,
  query,
  category,
}: {
  terms: TGlossaryTerm[];
  query: string;
  category: TGlossaryCategory | null;
}) {
  const found: TFound[] = query ? searchGlossary(query, terms) : terms.map((item) => ({ item }));
  const shown = category ? found.filter(({ item }) => item.category === category) : found;

  if (shown.length === 0) {
    return (
      <p className="px-[4px] py-[20px] text-center text-[13px] text-label">
        {query ? `Nothing matches “${query}”.` : 'Nothing here yet.'}
      </p>
    );
  }
  if (query) {
    return (
      <ul className="mb-[10px] flex flex-col gap-[4px]">
        {shown.map((hit) => (
          <ResultRow key={hit.item.id} {...hit} />
        ))}
      </ul>
    );
  }
  const letters = Map.groupBy(shown, ({ item }) => item.term[0].toUpperCase());
  return [...letters].map(([letter, group]) => (
    <section key={letter} className="mb-[10px]">
      <h3 className="sticky top-0 z-[1] bg-[#f0f2f4] px-[4px] py-[3px] text-[11px] leading-[15px] font-bold tracking-[0.8px] text-label">
        {letter}
      </h3>
      <ul className="flex flex-col gap-[4px]">
        {group.map((hit) => (
          <ResultRow key={hit.item.id} {...hit} />
        ))}
      </ul>
    </section>
  ));
}

/** The glossary's list for the URL's `q` and `field`. */
export async function GlossaryResults({ searchParams }: { searchParams: TSearchParams }) {
  const [{ q, field }, terms] = await Promise.all([
    loadGlossaryParams(searchParams),
    getGlossaryTerms(),
  ]);
  return <ResultsList terms={terms} query={normaliseGlossaryQuery(q)} category={field} />;
}

const STEP =
  'flex h-[34px] items-center gap-[6px] rounded-full border border-rule px-[14px] text-[12px] font-semibold text-primary-8 hover:border-neutral-2 hover:bg-[#f5f9ff]';

function Inline({ text }: { text: string }) {
  return inlineParts(text).map(({ text: part, href, strong }) => {
    if (href) {
      return (
        <a
          key={href + part}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary-8 underline underline-offset-2 hover:text-primary-9"
        >
          {part}
        </a>
      );
    }
    return strong ? (
      <strong key={part} className="font-semibold text-primary-9">
        {part}
      </strong>
    ) : (
      part
    );
  });
}

const TEXT = 'text-[15px] leading-[25px] text-neutral-4';

/** One paragraph, or a list when every line starts with `- `. */
function Paragraph({ text }: { text: string }) {
  const lines = text.split('\n');
  if (!lines.every((line) => line.startsWith('- '))) {
    return (
      <p className={TEXT}>
        <Inline text={text} />
      </p>
    );
  }
  return (
    <ul className={cn(TEXT, 'flex list-disc flex-col gap-[6px] pl-[22px]')}>
      {lines.map((line) => (
        <li key={line}>
          <Inline text={line.slice(2)} />
        </li>
      ))}
    </ul>
  );
}

/** One term in full: its name, section, the old glossary's Type and Status, and its text. */
function TermCard({ terms, id }: { terms: TGlossaryTerm[]; id: string }) {
  const index = Math.max(
    terms.findIndex((t) => t.id === id),
    0
  );
  const term = terms[index];
  const prev = terms[(index - 1 + terms.length) % terms.length];
  const next = terms[(index + 1) % terms.length];

  return (
    <div className="flex max-w-[760px] flex-col gap-[22px]" data-testid="glossary-term">
      {/* level with the middle of the category tiles, as a course's title is */}
      <header
        data-learn="head"
        // on a phone the steps to the terms either side go under the name, not beside it, which ran past the card
        className="flex min-h-[86px] items-center justify-between gap-[20px] max-md:min-h-0 max-md:flex-col max-md:items-start max-md:gap-[14px]"
      >
        <div className="flex flex-col gap-[7px]">
          <h1
            lang="en"
            className="text-[31px] leading-[38px] font-bold text-primary-9 hyphens-auto max-md:text-[26px] max-md:leading-[32px]"
          >
            {term.term}
          </h1>
          <p className="flex flex-wrap items-center gap-[12px] text-[12.5px] leading-[17px] text-label">
            <CategoryTag category={term.category} />
            {term.type && <span>Type: {term.type}</span>}
            {term.status && <span>Status: {term.status}</span>}
          </p>
        </div>
        <div className="flex shrink-0 gap-[6px]">
          <GlossaryTermLink id={prev.id} className={STEP} title={prev.term}>
            <ChevronLeftIcon className="-ml-[4px] size-[16px] shrink-0" />
            <span className="max-w-[110px] truncate">{prev.term}</span>
          </GlossaryTermLink>
          <GlossaryTermLink id={next.id} className={STEP} title={next.term}>
            <span className="max-w-[110px] truncate">{next.term}</span>
            <ChevronRightIcon className="-mr-[4px] size-[16px] shrink-0" />
          </GlossaryTermLink>
        </div>
      </header>

      <div className="flex flex-col gap-[14px]">
        {term.body.map((para) => (
          <Paragraph key={para.slice(0, 32)} text={para} />
        ))}
      </div>
    </div>
  );
}

/** The term the URL opens (`term`), or the default one if it names none that exists. */
export async function GlossaryTerm({ searchParams }: { searchParams: TSearchParams }) {
  const [{ term }, terms] = await Promise.all([
    loadGlossaryParams(searchParams),
    getGlossaryTerms(),
  ]);
  const id = terms.some((t) => t.id === term) ? term : DEFAULT_GLOSSARY_TERM;
  return <TermCard terms={terms} id={id} />;
}
