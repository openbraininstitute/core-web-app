'use client';

import { Detail } from '../../../shared/detail-list';
import { formatDateTime } from '../../../shared/format';
import { Sheet } from '../../../shared/sheet';
import { AdminLink } from '../../../shell/admin-link';
import { ledgerAccountName, MOVEMENT_NAMES, splitLedgers } from '../helpers';
import { Credits } from './cells';

import type { TJournalEntry, TLedgerEntry } from '../types';

function Sides({ ledgers, known }: { ledgers: TLedgerEntry[]; known: Map<string, string> }) {
  return (
    <span className="flex flex-col">
      {ledgers.map((ledger) => (
        <span key={ledger.id} className="flex items-center justify-between gap-3">
          <span className="truncate">{ledgerAccountName(ledger, known)}</span>
          <Credits amount={ledger.amount.replace(/^-/, '')} />
        </span>
      ))}
    </span>
  );
}

/** One journal entry over the list, from the row the operator opened. */
export function EntrySheet({
  entry,
  known,
  onClose,
}: {
  entry: TJournalEntry | null;
  /** The lab's own accounts by id, as the page names them. */
  known: Map<string, string>;
  onClose: () => void;
}) {
  if (!entry) return null;
  const { debited, credited } = splitLedgers(entry.ledgers);
  const properties = Object.entries(entry.properties ?? {});

  return (
    <Sheet
      open
      onClose={onClose}
      kind={`Journal entry #${entry.id}`}
      title={MOVEMENT_NAMES[entry.transaction_type] ?? entry.transaction_type}
    >
      <dl className="grid grid-cols-[8rem_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
        <Detail label="When">{formatDateTime(entry.transaction_datetime)}</Detail>
        <Detail label="From">
          <Sides ledgers={debited} known={known} />
        </Detail>
        <Detail label="To">
          <Sides ledgers={credited} known={known} />
        </Detail>
        <Detail label="Job">
          {entry.job_id && <AdminLink kind="accountingJob" id={entry.job_id} />}
        </Detail>
        <Detail label="Price">
          {entry.price_id !== null && (
            <AdminLink
              kind="accountingPrice"
              id={String(entry.price_id)}
              label={`#${entry.price_id}`}
            />
          )}
        </Detail>
        <Detail label="Discount">{entry.discount_id !== null && `#${entry.discount_id}`}</Detail>
        {properties.map(([key, value]) => (
          <Detail key={key} label={key}>
            {typeof value === 'string' ? value : JSON.stringify(value)}
          </Detail>
        ))}
      </dl>
    </Sheet>
  );
}
