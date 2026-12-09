'use client';

import { useQuery } from '@tanstack/react-query';
import { usePathname } from 'next/navigation';

import { adminQueryKeys } from '../../../query-keys';
import { Loaded } from '../../../shared/load-state';
import { SummaryCard, SummaryList } from '../../../shared/summary-card';
import { tabHref } from '../../../shared/tab-href';
import { listJournal } from '../api';
import { MovementRow } from './cells';

const RECENT = 5;

/** The lab account's last few movements, with a way into the Journal tab. */
export function RecentActivity({ accountId }: { accountId: string }) {
  const pathname = usePathname();
  const query = useQuery({
    queryKey: adminQueryKeys.accountingRecent(accountId),
    queryFn: ({ signal }) =>
      listJournal({ account_id: accountId, page: 1, page_size: RECENT }, signal),
  });

  return (
    <SummaryCard
      title="Recent activity on the lab account"
      link={{ href: tabHref(pathname, 'journal'), label: 'Open the journal' }}
    >
      <Loaded query={query} what="the recent movements">
        {({ data }) =>
          data.length ? (
            <SummaryList>
              {data.map((entry) => (
                <MovementRow key={entry.id} entry={entry} />
              ))}
            </SummaryList>
          ) : (
            <p className="text-neutral-4 text-sm">No movements yet.</p>
          )
        }
      </Loaded>
    </SummaryCard>
  );
}
