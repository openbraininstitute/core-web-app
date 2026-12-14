'use client';

import { RiMore2Fill } from '@remixicon/react';
import { useState } from 'react';
import { match, P } from 'ts-pattern';

import { useAppNotification } from '@/components/notification';
import { useCopyToClipboard } from '@/hooks/useCopyClipboard';
import { Button } from '@/ui/molecules/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/ui/molecules/dropdown-menu';
import { ListPagination } from '@/ui/molecules/list-pagination';
import { formatNumber } from '@/utils/format';

import { isNotFound } from '../../../shared/errors';
import { LoadFailure } from '../../../shared/load-state';
import { MeterSwatch, StackedMeter } from '../../../shared/stacked-meter';
import { MeterTone } from '../../../shared/stacked-meter/types';
import { StatusPill } from '../../../shared/status-pill';
import { useCapability } from '../../../shell/capability-gate';
import {
  creditParts,
  creditTones,
  creditTotal,
  foldDeletedEmpty,
  formatCredits,
  holdsAny,
  labAccountOf,
} from '../helpers';
import { CreditAccountKind } from '../types';
import { AccountStatusDialog, AccountStatusItem } from './account-status';
import { EnabledPill, HeldLink } from './cells';
import { ManageCredits } from './manage-credits';
import { useLabCredits, useReserveId } from './queries';

import type { TCreditAccount } from '../types';

const ROWS_PER_PAGE = 20;

function useCopy(what: string) {
  const notification = useAppNotification();
  const [, copy] = useCopyToClipboard({
    onSuccess: () => notification.success({ message: `${what} copied`, placement: 'topRight' }),
  });
  return copy;
}

function ReserveIdItem({ projectId }: { projectId: string }) {
  const reserve = useReserveId(projectId);
  const copy = useCopy('Reserve account id');
  const label = match(reserve)
    .with({ isError: true }, () => "Couldn't find the reserve account")
    .with({ isPending: true }, () => 'Finding the reserve account…')
    .with({ data: null }, () => 'No reserve account yet')
    .otherwise(() => 'Copy reserve account id');

  return (
    <DropdownMenuItem
      disabled={!reserve.data}
      onSelect={() => {
        if (reserve.data) copy(reserve.data);
      }}
    >
      {label}
    </DropdownMenuItem>
  );
}

function ProjectMenu({
  account,
  labEnabled,
  readOnly,
  onStatus,
}: {
  account: TCreditAccount;
  labEnabled: boolean;
  readOnly: boolean;
  onStatus: () => void;
}) {
  const [open, setOpen] = useState(false);
  const canWrite = useCapability('accounting.write');
  const copy = useCopy('Account id');

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" aria-label={`Actions for ${account.name}`}>
          <RiMore2Fill size={16} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => copy(account.id)}>Copy account id</DropdownMenuItem>
        {open && <ReserveIdItem projectId={account.id} />}
        {canWrite && !readOnly && (
          <AccountStatusItem account={account} labEnabled={labEnabled} onSelect={onStatus} />
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function AccountRows({
  accounts,
  tones,
  labEnabled,
  readOnly,
  onStatus,
}: {
  accounts: TCreditAccount[];
  tones: ReturnType<typeof creditTones>;
  labEnabled: boolean;
  readOnly: boolean;
  onStatus: (account: TCreditAccount) => void;
}) {
  return accounts.map((account) => (
    <tr key={account.id} className="border-neutral-2 border-t">
      <td className="py-2 pr-3">
        <span className="flex min-w-0 items-center gap-2">
          <MeterSwatch tone={tones.get(account.id) ?? MeterTone.Muted} />
          <span className="text-primary-9 truncate font-semibold">{account.name}</span>
          {account.deleted && <StatusPill tone="neutral">Deleted</StatusPill>}
          <EnabledPill enabled={account.enabled} />
        </span>
      </td>
      <td className="py-2 pr-3 text-right font-mono tabular-nums">
        {formatCredits(account.balance)}
      </td>
      <td className="py-2 pr-3 text-right font-mono tabular-nums">
        {account.kind === CreditAccountKind.Lab || !holdsAny(account.held) ? (
          <span className="text-neutral-4">—</span>
        ) : (
          <span className="text-primary-9">
            <HeldLink held={account.held} projectId={account.id} />
          </span>
        )}
      </td>
      <td className="w-10 py-1 text-right">
        {account.kind === CreditAccountKind.Project && (
          <ProjectMenu
            account={account}
            labEnabled={labEnabled}
            readOnly={readOnly}
            onStatus={() => onStatus(account)}
          />
        )}
      </td>
    </tr>
  ));
}

function CreditsCard({
  accounts,
  labName,
  readOnly,
}: {
  accounts: TCreditAccount[];
  labName: string;
  readOnly: boolean;
}) {
  const [page, setPage] = useState(1);
  const [showFolded, setShowFolded] = useState(false);
  const [changing, setChanging] = useState<TCreditAccount | null>(null);
  const labEnabled = labAccountOf(accounts)?.enabled ?? false;
  const tones = creditTones(accounts);
  const { listed, folded } = foldDeletedEmpty(accounts);
  const rows = showFolded ? [...listed, ...folded] : listed;
  const current = Math.min(page, Math.max(1, Math.ceil(rows.length / ROWS_PER_PAGE)));
  const shown = rows.slice((current - 1) * ROWS_PER_PAGE, current * ROWS_PER_PAGE);

  return (
    <section
      aria-label="Credits"
      data-testid="lab-credits"
      className="border-neutral-2 flex flex-col gap-4 rounded-lg border bg-white p-5"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-neutral-4">Credits</h2>
          <span className="flex items-center gap-2">
            <span className="text-primary-9 font-mono text-2xl font-bold tabular-nums">
              {formatCredits(creditTotal(accounts))}
            </span>
            <EnabledPill enabled={labEnabled} />
          </span>
        </div>
        {!readOnly && <ManageCredits accounts={accounts} labName={labName} />}
      </div>
      <StackedMeter parts={creditParts(accounts)} label="Credits" format={formatNumber} />
      <table className="w-full table-fixed text-sm">
        <caption className="sr-only">Where the credits sit</caption>
        <thead>
          <tr className="text-neutral-4 text-left">
            <th className="pr-3 pb-2 font-normal">Account</th>
            <th className="w-32 pr-3 pb-2 text-right font-normal">Balance</th>
            <th className="w-32 pr-3 pb-2 text-right font-normal">Held</th>
            <th className="w-10 pb-2">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          <AccountRows
            accounts={shown}
            tones={tones}
            labEnabled={labEnabled}
            readOnly={readOnly}
            onStatus={setChanging}
          />
        </tbody>
      </table>
      {folded.length > 0 && (
        <button
          type="button"
          className="text-neutral-4 hover:text-primary-9 self-start text-sm underline-offset-2 hover:underline"
          onClick={() => {
            setShowFolded(!showFolded);
            setPage(1);
          }}
        >
          {showFolded
            ? 'Hide the deleted projects that hold no credits'
            : `${folded.length} deleted ${folded.length === 1 ? 'project holds' : 'projects hold'} no credits`}
        </button>
      )}
      <ListPagination
        current={current}
        pageSize={ROWS_PER_PAGE}
        total={rows.length}
        onChange={setPage}
      />
      {changing && <AccountStatusDialog account={changing} onClose={() => setChanging(null)} />}
    </section>
  );
}

/** Where a lab's credits sit: the lab account, each project and what running jobs hold. */
export function LabCredits({
  vlabId,
  labName,
  readOnly = false,
}: {
  vlabId: string;
  labName: string;
  readOnly?: boolean;
}) {
  const { data, error } = useLabCredits(vlabId);

  return match({ data, error })
    .when(
      () => isNotFound(error),
      () => (
        <p className="border-neutral-2 text-neutral-4 rounded-lg border bg-white p-5">
          No credits account for this lab.
        </p>
      )
    )
    .with({ data: P.nonNullable }, (found) => (
      <CreditsCard accounts={found.data} labName={labName} readOnly={readOnly} />
    ))
    .with({ error: P.nonNullable }, (failed) => (
      <LoadFailure error={failed.error} what="the lab's credits" />
    ))
    .otherwise(() => <p className="text-neutral-4 p-5">Loading the lab's credits</p>);
}
