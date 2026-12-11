'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { formatDateTime } from '../../../shared/format';
import { StatusPill } from '../../../shared/status-pill';
import { SummaryRow } from '../../../shared/summary-card';
import { tabHref } from '../../../shared/tab-href';
import {
  creditedAmount,
  formatCredits,
  holdsAny,
  JOB_PHASES,
  jobPhase,
  movementName,
  WINDOW_STATUSES,
  windowStatus,
} from '../helpers';
import { AccountingFilter, JobStatusFilter } from '../types';

import type { TAccountingJob, TJournalEntry, TValidity } from '../types';

export function Credits({ amount }: { amount: string | null | undefined }) {
  return <span className="font-mono tabular-nums">{amount ?? '—'}</span>;
}

/** Held credits, linked to the open jobs holding them on this page's Usage tab. */
export function HeldLink({ held, projectId }: { held: string; projectId?: string }) {
  const pathname = usePathname();
  if (!holdsAny(held)) return formatCredits(held);
  const filter: Record<string, string> = projectId ? { [AccountingFilter.Project]: projectId } : {};

  return (
    <Link
      href={tabHref(pathname, 'usage', { ...filter, status: JobStatusFilter.Open })}
      prefetch={false}
      title="Open the jobs holding these credits"
      className="hover:underline"
    >
      {formatCredits(held)}
    </Link>
  );
}

export function MovementRow({ entry }: { entry: TJournalEntry }) {
  return (
    <SummaryRow
      title={<span className="text-primary-9">{movementName(entry)}</span>}
      detail={formatDateTime(entry.transaction_datetime)}
      end={<Credits amount={creditedAmount(entry)} />}
    />
  );
}

export function EnabledPill({ enabled }: { enabled: boolean }) {
  return enabled ? null : <StatusPill tone="bad">Disabled</StatusPill>;
}

export function JobPhasePill({ job }: { job: TAccountingJob }) {
  const { label, tone } = JOB_PHASES[jobPhase(job)];
  return <StatusPill tone={tone}>{label}</StatusPill>;
}

export function WindowStatusPill({ window }: { window: TValidity }) {
  const { label, tone } = WINDOW_STATUSES[windowStatus(window)];
  return <StatusPill tone={tone}>{label}</StatusPill>;
}
