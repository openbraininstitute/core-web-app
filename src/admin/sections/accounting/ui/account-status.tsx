'use client';

import { useQuery } from '@tanstack/react-query';

import { DropdownMenuItem } from '@/ui/molecules/dropdown-menu';

import { adminQueryKeys } from '../../../query-keys';
import { FormModal } from '../../../shared/form-modal';
import { AdminLink } from '../../../shell/admin-link';
import { listJobs, setAccountEnabled } from '../api';
import { describeStatusChange, statusMenuAction } from '../helpers';
import { CreditAccountKind, JobStatusFilter } from '../types';
import { useDialogWrite } from './action-button';

import type { TCreditAccount } from '../types';

const OPEN_JOBS_SHOWN = 5;

function OpenJobs({ account }: { account: TCreditAccount }) {
  const scope =
    account.kind === CreditAccountKind.Lab ? { vlab_id: account.id } : { proj_id: account.id };
  const jobs = useQuery({
    queryKey: adminQueryKeys.accountingOpenJobs(account.id),
    queryFn: ({ signal }) =>
      listJobs(
        { ...scope, status: JobStatusFilter.Open, page: 1, page_size: OPEN_JOBS_SHOWN },
        signal
      ),
  });

  if (jobs.isPending) return <p>Looking for open jobs…</p>;
  if (jobs.isError) return <p>Couldn't check for open jobs.</p>;
  const { data, pagination } = jobs.data;
  if (!pagination.total) return <p>No jobs are open on it.</p>;

  return (
    <div className="flex flex-col gap-1">
      <p>
        {pagination.total} open {pagination.total === 1 ? 'job keeps' : 'jobs keep'} running but
        can't be charged until it's enabled again:
      </p>
      <ul className="list-disc pl-5">
        {data.map((job) => (
          <li key={job.id}>
            <AdminLink kind="accountingJob" id={job.id} label={job.name || undefined} />
          </li>
        ))}
        {pagination.total > data.length && <li>and {pagination.total - data.length} more</li>}
      </ul>
    </div>
  );
}

/** The menu item that opens `AccountStatusDialog` for an account. */
export function AccountStatusItem({
  account,
  labEnabled,
  onSelect,
}: {
  account: TCreditAccount;
  labEnabled: boolean;
  onSelect: () => void;
}) {
  const { label, disabled } = statusMenuAction(account.enabled, labEnabled);
  return (
    <DropdownMenuItem disabled={disabled} onSelect={onSelect}>
      {label}
    </DropdownMenuItem>
  );
}

/** Disables or enables one account; a lab's change reaches all its projects. */
export function AccountStatusDialog({
  account,
  onClose,
}: {
  account: TCreditAccount;
  onClose: () => void;
}) {
  const enabling = !account.enabled;
  const isLab = account.kind === CreditAccountKind.Lab;
  const subject = isLab ? 'the lab and all its projects' : 'this project';
  const { pending, send } = useDialogWrite(
    {
      write: () => setAccountEnabled(account.id, { enabled: enabling }),
      done: (result) => (result ? describeStatusChange(result) : 'Done'),
      failed: `Couldn't ${enabling ? 'enable' : 'disable'} the account`,
    },
    onClose
  );
  const name = isLab ? 'the lab account' : account.name;

  return (
    <FormModal
      title={enabling ? `Enable ${name}?` : `Disable ${name}?`}
      description={
        enabling ? (
          <p>
            {isLab
              ? 'Enables the lab and every one of its projects, including any disabled one by one before.'
              : 'Enables this project, so its jobs can be charged again.'}
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            <p>
              Freezes spending on {subject} without moving credits: accounting refuses reservations,
              charges and every credit move on them, and the balances stay.
            </p>
            <OpenJobs account={account} />
          </div>
        )
      }
      fields={[]}
      okText={enabling ? 'Enable account' : 'Disable account'}
      danger={!enabling}
      pending={pending}
      onSubmit={() => send(undefined)}
      onClose={onClose}
    />
  );
}
