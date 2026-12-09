'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { match, P } from 'ts-pattern';

import { adminQueryKeys } from '../../../query-keys';
import { isNotFound } from '../../../shared/errors';
import { formatDateTime } from '../../../shared/format';
import { Loaded, LoadFailure } from '../../../shared/load-state';
import { StatusPill } from '../../../shared/status-pill';
import { AdminLink } from '../../../shell/admin-link';
import { listJobs } from '../api';
import { formatCredits, holdsAny } from '../helpers';
import { JobStatusFilter } from '../types';
import { JobPhasePill } from './cells';
import { ManageCredits } from './manage-credits';
import { useLabCredits } from './queries';

import type { ReactNode } from 'react';
import type { TCreditAccount } from '../types';

const RECENT_JOBS = 5;

const CARD = 'border-neutral-2 flex flex-col gap-4 rounded-lg border bg-white p-5';

function Figure({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-neutral-4 text-sm">{label}</dt>
      <dd className="text-primary-9 font-mono text-xl font-bold tabular-nums">{children}</dd>
    </div>
  );
}

function Held({ account }: { account: TCreditAccount }) {
  const pathname = usePathname();
  if (!holdsAny(account.held)) return formatCredits(account.held);
  const query = new URLSearchParams({ tab: 'usage', status: JobStatusFilter.Open });
  return (
    <Link
      href={`${pathname}?${query}`}
      prefetch={false}
      title="Open the jobs holding these credits"
      className="hover:underline"
    >
      {formatCredits(account.held)}
    </Link>
  );
}

function CreditsCard({
  accounts,
  project,
  labName,
}: {
  accounts: TCreditAccount[];
  project: TCreditAccount;
  labName: string;
}) {
  const [lab] = accounts;

  return (
    <section aria-label="Credits" data-testid="project-credits" className={CARD}>
      <div className="flex items-start justify-between gap-4">
        <span className="flex items-center gap-2">
          <h2 className="text-neutral-4">Credits</h2>
          {!project.enabled && <StatusPill tone="bad">Disabled</StatusPill>}
        </span>
        <ManageCredits accounts={accounts} labName={labName} preselect={project.id} />
      </div>
      <dl className="grid grid-cols-3 gap-4">
        <Figure label="Balance">{formatCredits(project.balance)}</Figure>
        <Figure label="Held for running jobs">
          <Held account={project} />
        </Figure>
        <Figure label="The lab can still give">{formatCredits(lab.balance)}</Figure>
      </dl>
    </section>
  );
}

/** A project's credits, with the lab's balance it can draw on. */
export function ProjectCredits({
  vlabId,
  projectId,
  labName,
}: {
  vlabId: string;
  projectId: string;
  labName: string;
}) {
  const { data, error } = useLabCredits(vlabId);
  const project = data?.find(({ id }) => id === projectId);

  return match({ data, project, error })
    .when(
      () => isNotFound(error) || (data && !project),
      () => <p className={CARD}>No credits account for this project.</p>
    )
    .with({ data: P.nonNullable, project: P.nonNullable }, (found) => (
      <CreditsCard accounts={found.data} project={found.project} labName={labName} />
    ))
    .with({ error: P.nonNullable }, (failed) => (
      <LoadFailure error={failed.error} what="the project's credits" />
    ))
    .otherwise(() => <p className="text-neutral-4 p-5">Loading the project's credits</p>);
}

/** The project's last few jobs, with a way into its Usage tab. */
export function RecentJobs({ vlabId, projectId }: { vlabId: string; projectId: string }) {
  const pathname = usePathname();
  const query = useQuery({
    queryKey: adminQueryKeys.accountingRecentJobs(projectId),
    queryFn: ({ signal }) =>
      listJobs({ vlab_id: vlabId, proj_id: projectId, page: 1, page_size: RECENT_JOBS }, signal),
  });

  return (
    <section aria-label="Recent jobs" className={CARD}>
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-neutral-4">Recent jobs</h2>
        <Link
          href={`${pathname}?tab=usage`}
          prefetch={false}
          className="text-primary-9 text-sm hover:underline"
        >
          Open the usage
        </Link>
      </div>
      <Loaded query={query} what="the recent jobs">
        {({ data }) =>
          data.length ? (
            <ul className="flex flex-col text-sm">
              {data.map((job) => (
                <li
                  key={job.id}
                  className="border-neutral-2 flex items-center justify-between gap-3 border-t py-1.5"
                >
                  <span className="flex min-w-0 flex-col leading-tight">
                    <AdminLink
                      kind="accountingJob"
                      id={job.id}
                      label={job.name || undefined}
                      className="truncate"
                    />
                    <span className="text-neutral-4">{formatDateTime(job.started_at)}</span>
                  </span>
                  <JobPhasePill job={job} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-neutral-4 text-sm">No jobs yet.</p>
          )
        }
      </Loaded>
    </section>
  );
}
