'use client';

import Link, { useLinkStatus } from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { debounce, useQueryState } from 'nuqs';
import { type ReactNode, useTransition } from 'react';

import { AllTopicsIcon } from '@/features/learn/components/icons';
import {
  DEFAULT_GLOSSARY_TERM,
  FIELD_ICON,
  GLOSSARY_CATEGORIES,
  GLOSSARY_PARAMS,
  SEARCH_DEBOUNCE_MS,
} from '@/features/learn/glossary/constants';
import { listBox } from '@/features/learn/helpers';
import { ScrollableRow } from '@/ui/molecules/scrollable';
import { cn } from '@/utils/css-class';

const CHIP_ICON = 'size-[12px] shrink-0';

function SearchIcon() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="size-[14px] shrink-0">
      <circle cx="7" cy="7" r="4.6" fill="none" stroke="currentColor" strokeWidth="1.3" />
      <path d="m10.4 10.4 3.1 3.1" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

/**
 * The glossary's left-hand box: the search and the category chips write the URL (`q`, `field`) in
 * a transition, and the server renders the list (`children`) for it; the old list stays, dimmed,
 * until the new one is in.
 */
export function GlossaryIndex({ children }: { children: ReactNode }) {
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useQueryState(
    'q',
    GLOSSARY_PARAMS.q.withOptions({ shallow: false, startTransition })
  );
  const [category, setCategory] = useQueryState(
    'field',
    GLOSSARY_PARAMS.field.withOptions({ shallow: false, startTransition })
  );
  const search = (value: string) =>
    setQuery(value, { limitUrlUpdates: value ? debounce(SEARCH_DEBOUNCE_MS) : undefined });

  const lb = listBox();
  const chip = lb.chip;

  return (
    <div className={lb.box}>
      <label className="flex h-[38px] items-center gap-[8px] rounded-full border border-rule bg-white px-[14px] text-label focus-within:border-primary-5 focus-within:shadow-[0_0_0_3px_rgba(24,144,255,0.12)]">
        <SearchIcon />
        <input
          value={query}
          onChange={(e) => search(e.target.value)}
          placeholder="Search terms, abbreviations, meanings"
          aria-label="Search the glossary"
          className="min-w-0 flex-1 bg-transparent text-[13px] text-primary-9 outline-none placeholder:text-neutral-3"
        />
        {query && (
          <button
            type="button"
            onClick={() => search('')}
            aria-label="Clear the search"
            className="text-[15px] leading-none hover:text-primary-9"
          >
            ×
          </button>
        )}
      </label>

      <ScrollableRow contentClassName="gap-[6px]">
        <button type="button" className={chip(!category)} onClick={() => setCategory(null)}>
          <AllTopicsIcon className={CHIP_ICON} />
          All
        </button>
        {GLOSSARY_CATEGORIES.map((c) => {
          const Icon = FIELD_ICON[c];
          return (
            <button
              key={c}
              type="button"
              className={chip(category === c)}
              aria-pressed={category === c}
              onClick={() => setCategory(category === c ? null : c)}
            >
              <Icon className={CHIP_ICON} />
              {c}
            </button>
          );
        })}
      </ScrollableRow>

      <div
        aria-busy={pending}
        data-testid="glossary-results"
        className={cn(
          'secondary-scrollbar -mr-[6px] min-h-0 flex-1 overflow-y-auto pr-[6px] transition-opacity',
          pending && 'opacity-60'
        )}
      >
        {children}
      </div>
    </div>
  );
}

/** Marks its link while the navigation it started is still loading (`has-[[data-pending]]:` on the link). */
function LinkPending() {
  const { pending } = useLinkStatus();
  return pending ? <span data-pending hidden /> : null;
}

/**
 * A link that opens a term (`?term=<id>`), keeping the rest of the URL. Not prefetched: the list
 * shows over a hundred of them, and a term is one small request rendered from the server's cache.
 */
export function GlossaryTermLink({
  id,
  row,
  className,
  currentClassName,
  otherClassName,
  title,
  children,
}: {
  id: string;
  /** One of the list's rows, which the Learn page's selected looks style (learn.css). */
  row?: boolean;
  className?: string;
  /** Added when this term is the one opened, and when it is not. */
  currentClassName?: string;
  otherClassName?: string;
  title?: string;
  children: ReactNode;
}) {
  const params = useSearchParams();
  const current = (params.get('term') ?? DEFAULT_GLOSSARY_TERM) === id;
  const next = new URLSearchParams(params);
  next.set('term', id);

  return (
    <Link
      href={`?${next}`}
      replace
      scroll={false}
      prefetch={false}
      aria-current={current ? 'true' : undefined}
      data-learn={row ? 'row' : undefined}
      title={title}
      className={cn(
        'has-[[data-pending]]:animate-pulse',
        className,
        current ? currentClassName : otherClassName
      )}
    >
      <LinkPending />
      {children}
    </Link>
  );
}

/** A link into the project the Learn page is in: `to` is the path under the project's root. */
export function GlossaryProjectLink({
  to,
  className,
  children,
}: {
  to: string;
  className?: string;
  children: ReactNode;
}) {
  const project = usePathname().replace(/\/learn$/, '');
  return (
    <Link href={`${project}${to}`} className={className}>
      {children}
    </Link>
  );
}
