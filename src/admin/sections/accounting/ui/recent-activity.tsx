'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { adminQueryKeys } from '../../../query-keys';
import { formatDateTime } from '../../../shared/format';
import { Loaded } from '../../../shared/load-state';
import { listJournal } from '../api';
import { MOVEMENT_NAMES, splitLedgers, sumCredits } from '../helpers';
import { Credits } from './cells';

const RECENT = 5;

/** The last few movements on an account, with a way into its journal. */
export function RecentActivity({ accountId, title }: { accountId: string; title: string }) {
  const pathname = usePathname();
  const query = useQuery({
    queryKey: adminQueryKeys.accountingRecent(accountId),
    queryFn: ({ signal }) =>
      listJournal({ account_id: accountId, page: 1, page_size: RECENT }, signal),
  });

  return (
    <section
      aria-label={title}
      className="border-neutral-2 flex flex-col gap-3 rounded-lg border bg-white p-5"
    >
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-neutral-4">{title}</h2>
        <Link
          href={`${pathname}?tab=journal`}
          prefetch={false}
          className="text-primary-9 text-sm hover:underline"
        >
          Open the journal
        </Link>
      </div>
      <Loaded query={query} what="the recent movements">
        {({ data }) =>
          data.length ? (
            <ul className="flex flex-col text-sm">
              {data.map((entry) => (
                <li
                  key={entry.id}
                  className="border-neutral-2 flex items-center justify-between gap-3 border-t py-1.5"
                >
                  <span className="flex min-w-0 flex-col leading-tight">
                    <span className="text-primary-9">
                      {MOVEMENT_NAMES[entry.transaction_type] ?? entry.transaction_type}
                    </span>
                    <span className="text-neutral-4">
                      {formatDateTime(entry.transaction_datetime)}
                    </span>
                  </span>
                  <Credits
                    amount={sumCredits(
                      splitLedgers(entry.ledgers).credited.map(({ amount }) => amount)
                    )}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-neutral-4 text-sm">No movements yet.</p>
          )
        }
      </Loaded>
    </section>
  );
}
