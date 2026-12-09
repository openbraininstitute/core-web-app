'use client';

import { Segmented, Select } from 'antd';
import { parseAsInteger, parseAsString, parseAsStringLiteral, useQueryState } from 'nuqs';
import { useEffect, useState } from 'react';
import { match } from 'ts-pattern';

import { adminQueryKeys } from '../../../query-keys';
import { useDayRange } from '../../../shared/day';
import { formatDateTime } from '../../../shared/format';
import { AdminPagedGrid, pagedSource } from '../../../shared/grid';
import { AdminLink } from '../../../shell/admin-link';
import { listJournal } from '../api';
import {
  dayBounds,
  ledgerAccountName,
  MOVEMENT_NAMES,
  splitLedgers,
  sumCredits,
  TRANSACTION_OPTIONS,
} from '../helpers';
import { Credits } from './cells';
import { EntrySheet } from './entry-sheet';
import { useOptionFilter } from './filters';
import { useLabProjectNames, useReserveId } from './queries';

import type { ISimpleColumn } from '@/features/data-grid/presets/simple-grid';
import type { TJournalEntry, TJournalFilters, TLedgerEntry } from '../types';

const JOURNAL_SOURCE = pagedSource(listJournal);

const Side = { Account: 'account', Reserve: 'reserve' } as const;
const SIDES = [
  { value: Side.Account, label: 'Account' },
  { value: Side.Reserve, label: 'Reserve' },
];

/** The query params the Journal tab owns. */
export const JOURNAL_PARAMS = ['account', 'side', 'type', 'from', 'to', 'entry'];

function Accounts({ ledgers, known }: { ledgers: TLedgerEntry[]; known: Map<string, string> }) {
  return (
    <span className="flex min-w-0 flex-col leading-tight">
      {ledgers.map((ledger) => (
        <span key={ledger.id} className="truncate">
          {ledgerAccountName(ledger, known)}
        </span>
      ))}
    </span>
  );
}

const creditedAmount = (entry: TJournalEntry) =>
  sumCredits(splitLedgers(entry.ledgers).credited.map(({ amount }) => amount));

function useEntryDrawer() {
  const [entryId, setEntryId] = useQueryState(
    'entry',
    parseAsInteger.withOptions({ shallow: true, history: 'push' })
  );
  const [opened, setOpened] = useState(() => new Map<number, TJournalEntry>());
  const unknown = entryId !== null && !opened.has(entryId);

  // Accounting can't fetch one entry yet, so a link to one not opened here is dropped.
  useEffect(() => {
    if (unknown) setEntryId(null, { history: 'replace' });
  }, [unknown, setEntryId]);

  return {
    open: entryId === null ? null : (opened.get(entryId) ?? null),
    show: (next: TJournalEntry) => {
      setOpened(new Map(opened).set(next.id, next));
      setEntryId(next.id);
    },
    close: () => setEntryId(null, { history: 'replace' }),
  };
}

/** One account's movements at a time: the lab account, a project, or a project's reserve. */
export function JournalTab({ vlabId, projectId }: { vlabId: string; projectId?: string }) {
  const names = useLabProjectNames(vlabId);
  const [account, setAccount] = useQueryState(
    'account',
    parseAsString.withDefault(projectId ?? vlabId).withOptions({ shallow: true })
  );
  const [side, setSide] = useQueryState(
    'side',
    parseAsStringLiteral(Object.values(Side)).withDefault(Side.Account).withOptions({
      shallow: true,
    })
  );
  const isLab = account === vlabId;
  const wantsReserve = side === Side.Reserve && !isLab;
  const reserve = useReserveId(account, wantsReserve);
  const type = useOptionFilter({
    key: 'type',
    placeholder: 'Any movement',
    options: TRANSACTION_OPTIONS,
  });
  const range = useDayRange();
  const bounds = dayBounds(range.from, range.to);
  const drawer = useEntryDrawer();

  const projectName = (id: string) => names.get(id)?.name ?? `${id.slice(0, 8)}…`;
  const known = new Map<string, string>([
    [vlabId, 'Lab account'],
    ...[...names].map(([id, { name }]): [string, string] => [id, name]),
    ...(reserve.data
      ? [[reserve.data, `${projectName(account)}, reserve`] as [string, string]]
      : []),
  ]);
  const accountOptions = [
    ...(projectId ? [] : [{ value: vlabId, label: 'Lab account' }]),
    ...(projectId
      ? [{ value: projectId, label: projectName(projectId) }]
      : [...names].map(([id, { name }]) => ({ value: id, label: name }))),
  ];

  const columns: Array<ISimpleColumn<TJournalEntry>> = [
    {
      id: 'transaction_datetime',
      header: 'When',
      width: { width: 170 },
      getValue: (entry) => formatDateTime(entry.transaction_datetime),
    },
    {
      id: 'movement',
      header: 'Movement',
      width: { width: 170 },
      renderCell: (entry) => (
        <button
          type="button"
          onClick={() => drawer.show(entry)}
          className="text-primary-9 font-semibold hover:underline"
        >
          {MOVEMENT_NAMES[entry.transaction_type] ?? entry.transaction_type}
        </button>
      ),
    },
    {
      id: 'from',
      header: 'From',
      width: { flex: 1, minWidth: 160 },
      renderCell: (entry) => (
        <Accounts ledgers={splitLedgers(entry.ledgers).debited} known={known} />
      ),
    },
    {
      id: 'to',
      header: 'To',
      width: { flex: 1, minWidth: 160 },
      renderCell: (entry) => (
        <Accounts ledgers={splitLedgers(entry.ledgers).credited} known={known} />
      ),
    },
    {
      id: 'amount',
      header: 'Amount',
      width: { width: 130 },
      renderCell: (entry) => <Credits amount={creditedAmount(entry)} />,
    },
    {
      id: 'job',
      header: 'Job',
      width: { width: 120 },
      renderCell: (entry) => <AdminLink kind="accountingJob" id={entry.job_id} />,
    },
  ];

  const accountId = wantsReserve ? reserve.data : account;
  const list = match({ wantsReserve, reserve })
    .with({ wantsReserve: true, reserve: { isPending: true } }, () => (
      <p className="text-neutral-4">Finding the reserve account</p>
    ))
    .with({ wantsReserve: true, reserve: { isError: true } }, () => (
      <p className="text-neutral-4">Couldn't find the reserve account.</p>
    ))
    .with({ wantsReserve: true, reserve: { data: null } }, () => (
      <p className="text-neutral-4">
        This project has never held credits for a job, so its reserve has no movements.
      </p>
    ))
    .otherwise(() => (
      <AdminPagedGrid<TJournalEntry>
        what="movements"
        columns={columns}
        getRowId={(entry) => String(entry.id)}
        dataSource={JOURNAL_SOURCE}
        queryKey={adminQueryKeys.accountingLabJournal(vlabId)}
        params={
          {
            account_id: accountId ?? undefined,
            transaction_type: type.value,
            transaction_after: bounds.after,
            transaction_before: bounds.before,
          } satisfies TJournalFilters
        }
      />
    ));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        {!projectId && (
          <Select
            showSearch
            optionFilterProp="label"
            aria-label="Account"
            value={account}
            options={accountOptions}
            onChange={(next) => {
              setAccount(next);
              if (next === vlabId) setSide(null);
            }}
            className="w-64!"
          />
        )}
        <Segmented
          value={wantsReserve ? Side.Reserve : Side.Account}
          options={SIDES.map((option) => ({ ...option, disabled: isLab }))}
          onChange={(next) => setSide(next === Side.Account ? null : next)}
        />
        {type.control}
        {range.control}
      </div>
      {list}
      <p className="text-neutral-4 text-sm">
        A project's charges go through its reserve: pick Reserve to see them.
      </p>
      <EntrySheet entry={drawer.open} known={known} onClose={drawer.close} />
    </div>
  );
}
