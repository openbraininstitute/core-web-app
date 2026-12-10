import type { TGlossaryHit, TGlossaryTerm } from '@/features/learn/glossary/types';
import 'server-only';

import { CALLOUT_STYLES, Callout } from '@/features/learn/components/callout';
import { ChevronLeftIcon, ChevronRightIcon } from '@/features/learn/components/icons';
import {
  GlossaryProjectLink,
  GlossaryTermLink,
} from '@/features/learn/glossary/components/glossary-controls';
import {
  CATEGORY_COLOURS,
  DEFAULT_GLOSSARY_TERM,
  loadGlossaryParams,
  normaliseGlossaryQuery,
  type TGlossaryCategory,
} from '@/features/learn/glossary/constants';
import { GLOSSARY_TERMS } from '@/features/learn/glossary/content';
import { platformHref } from '@/features/learn/glossary/links';
import { markRanges, matchedRanges, searchGlossary } from '@/features/learn/glossary/search';
import { linkParts } from '@/features/learn/markdown';
import { cn } from '@/utils/css-class';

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
            {item.aka?.[0] && item.aka[0].length <= 6 && (
              <span className="ml-[6px] font-normal text-label">
                <Marked text={item.aka[0]} field="aka" matches={matches} />
              </span>
            )}
          </span>
          <span className="truncate text-[12px] leading-[17px] text-label">
            <Marked text={item.short} field="short" matches={matches} />
          </span>
        </span>
      </GlossaryTermLink>
    </li>
  );
}

/** The list for one search and category: A to Z under their letters, or best match first while searching. */
function ResultsList({ query, category }: { query: string; category: TGlossaryCategory | null }) {
  const found: TFound[] = query ? searchGlossary(query) : GLOSSARY_TERMS.map((item) => ({ item }));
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
  const { q, field } = await loadGlossaryParams(searchParams);
  return <ResultsList query={normaliseGlossaryQuery(q)} category={field} />;
}

const LABEL = 'text-[11px] leading-[15px] font-bold tracking-[0.8px] text-label uppercase';
const STEP =
  'flex h-[34px] items-center gap-[6px] rounded-full border border-rule px-[14px] text-[12px] font-semibold text-primary-8 hover:border-neutral-2 hover:bg-[#f5f9ff]';

/** One term in full; its links into the platform are relative to the project. */
function TermCard({ id, callout }: { id: string; callout?: number }) {
  const index = GLOSSARY_TERMS.findIndex((t) => t.id === id);
  const term = GLOSSARY_TERMS[index];
  const prev = GLOSSARY_TERMS[(index - 1 + GLOSSARY_TERMS.length) % GLOSSARY_TERMS.length];
  const next = GLOSSARY_TERMS[(index + 1) % GLOSSARY_TERMS.length];
  const related = (term.related ?? []).flatMap(
    (relatedId) => GLOSSARY_TERMS.find((t) => t.id === relatedId) ?? []
  );

  return (
    <div className="flex max-w-[760px] flex-col gap-[22px]" data-testid="glossary-term">
      {/* level with the middle of the category tiles, as a course's title is */}
      <header
        data-learn="head"
        // on a phone the steps to the terms either side go under the name, not beside it, which ran past the card
        className="flex min-h-[86px] items-center justify-between gap-[20px] max-md:min-h-0 max-md:flex-col max-md:items-start max-md:gap-[14px]"
      >
        <div className="flex flex-col gap-[7px]">
          {/* hyphenated where a long name would run past a phone's card (Afterhyperpolarisation) */}
          <h1
            lang="en"
            className="text-[31px] leading-[38px] font-bold text-primary-9 hyphens-auto max-md:text-[26px] max-md:leading-[32px]"
          >
            {term.term}
          </h1>
          <p className="flex flex-wrap items-center gap-[8px] text-[12.5px] leading-[17px] text-label">
            <CategoryTag category={term.category} />
            {term.aka?.length ? <span>also {term.aka.join(' · ')}</span> : null}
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

      <Callout design={callout}>{term.short}</Callout>

      <div className="flex flex-col gap-[14px]">
        {term.body.map((para) => (
          <p key={para.slice(0, 32)} className="text-[15px] leading-[25px] text-neutral-4">
            {linkParts(para).map(({ text, href }) =>
              href ? (
                <a
                  key={href + text}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary-8 underline underline-offset-2 hover:text-primary-9"
                >
                  {text}
                </a>
              ) : (
                text
              )
            )}
          </p>
        ))}
      </div>

      {term.facts?.length ? (
        <div className="flex flex-col gap-[10px]">
          <h2 className={LABEL}>Numbers to know</h2>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-[10px]">
            {term.facts.map((f) => (
              <div
                key={f.label}
                className="flex flex-col gap-[2px] rounded-[12px] border border-[#f0f0f0] bg-background px-[14px] py-[12px]"
              >
                <span className="text-[19px] leading-[26px] font-bold text-primary-9">
                  {f.value}
                </span>
                <span className="text-[12px] leading-[16px] text-label">{f.label}</span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {term.platform?.length ? (
        <div className="flex flex-col gap-[10px]">
          <h2 className={LABEL}>On the platform</h2>
          <ul className="flex flex-wrap gap-[8px]">
            {term.platform.map((path) => (
              <li key={path.join('/')}>
                <GlossaryProjectLink
                  to={platformHref(path, '')}
                  className="group flex items-center gap-[6px] rounded-full border border-[#d6e4ff] bg-white px-[12px] py-[5px] text-[12.5px] leading-[17px] text-primary-8 transition-colors hover:border-primary-8 hover:bg-[#f0f5ff]"
                >
                  {path.map((part, i) => (
                    <span key={part} className="flex items-center gap-[6px]">
                      {i > 0 && <span className="text-neutral-3">›</span>}
                      <span className={cn(i === path.length - 1 && 'font-semibold')}>{part}</span>
                    </span>
                  ))}
                  <span
                    aria-hidden="true"
                    className="text-label transition-transform group-hover:translate-x-[2px] group-hover:text-primary-8"
                  >
                    →
                  </span>
                </GlossaryProjectLink>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {related.length ? (
        <div className="flex flex-col gap-[10px]">
          <h2 className={LABEL}>Related</h2>
          <div className="flex flex-wrap gap-[8px]">
            {related.map((t) => (
              <GlossaryTermLink
                key={t.id}
                id={t.id}
                className="flex items-center gap-[7px] rounded-full bg-white px-[12px] py-[6px] text-[13px] leading-[18px] font-semibold text-primary-9 shadow-[inset_0_0_0_1px_#e8e8e8] hover:shadow-[inset_0_0_0_1px_#003a8c]"
              >
                <span
                  className="size-[7px] rounded-full"
                  style={{ background: CATEGORY_COLOURS[t.category][0] }}
                />
                {t.term}
              </GlossaryTermLink>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** The term the URL opens (`term`), or the default one if it names none that exists. */
export async function GlossaryTerm({ searchParams }: { searchParams: TSearchParams }) {
  const { term, callout } = await loadGlossaryParams(searchParams);
  const id = GLOSSARY_TERMS.some((t) => t.id === term) ? term : DEFAULT_GLOSSARY_TERM;
  return (
    <TermCard id={id} callout={callout !== null && CALLOUT_STYLES[callout] ? callout : undefined} />
  );
}
