import Link from 'next/link';

import type { ReactNode } from 'react';

export const CARD_CLASS = 'border-neutral-2 flex flex-col gap-4 rounded-lg border bg-white p-5';

/** A titled card on an overview, with an optional link to where its full list lives. */
export function SummaryCard({
  title,
  link,
  children,
}: {
  title: string;
  link?: { href: string; label: string };
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className={CARD_CLASS}>
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-neutral-4">{title}</h2>
        {link && (
          <Link
            href={link.href}
            prefetch={false}
            className="text-primary-9 text-sm hover:underline"
          >
            {link.label}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

export function SummaryList({ children }: { children: ReactNode }) {
  return <ul className="flex flex-col text-sm">{children}</ul>;
}

/** One row: what it is, when, and a figure or pill at the end. */
export function SummaryRow({
  title,
  detail,
  end,
}: {
  title: ReactNode;
  detail: ReactNode;
  end: ReactNode;
}) {
  return (
    <li className="border-neutral-2 flex items-center justify-between gap-3 border-t py-1.5">
      <span className="flex min-w-0 flex-col leading-tight">
        {title}
        <span className="text-neutral-4">{detail}</span>
      </span>
      {end}
    </li>
  );
}
