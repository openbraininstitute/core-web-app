'use client';

import { useQuery } from '@tanstack/react-query';
import { usePathname } from 'next/navigation';
import { match, P } from 'ts-pattern';

import { adminQueryKeys } from '../../../query-keys';
import { isNotFound } from '../../../shared/errors';
import { formatDateTime } from '../../../shared/format';
import { Loaded, LoadFailure } from '../../../shared/load-state';
import { CARD_CLASS, SummaryCard, SummaryList, SummaryRow } from '../../../shared/summary-card';
import { tabHref } from '../../../shared/tab-href';
import { AdminLink } from '../../../shell/admin-link';
import { listJobs } from '../api';
import { formatCredits, labAccountOf } from '../helpers';
import { EnabledPill, HeldLink, JobPhasePill } from './cells';
import { ManageCredits } from './manage-credits';
import { useLabCredits } from './queries';

import type { ReactNode } from 'react';
import type { TCreditAccount } from '../types';

const RECENT_JOBS = 5;

function Figure({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-neutral-4 text-sm">{label}</dt>
      <dd className="text-primary-9 font-mono text-xl font-bold tabular-nums">{children}</dd>
    </div>
  );
}

function CreditsCard({
  accounts,
  project,
  labName,
  readOnly,
}: {
  accounts: TCreditAccount[];
  project: TCreditAccount;
  labName: string;
  readOnly: boolean;
}) {
  const lab = labAccountOf(accounts);

  return (
    <section aria-label="Credits" data-testid="project-credits" className={CARD_CLASS}>
      <div className="flex items-start justify-between gap-4">
        <span className="flex items-center gap-2">
          <h2 className="text-neutral-4">Credits</h2>
          <EnabledPill enabled={project.enabled} />
        </span>
        {!readOnly && (
          <ManageCredits accounts={accounts} labName={labName} preselect={project.id} />
        )}
      </div>
      <dl className="grid grid-cols-3 gap-4">
        <Figure label="Balance">{formatCredits(project.balance)}</Figure>
        <Figure label="Held for running jobs">
          <HeldLink held={project.held} />
        </Figure>
        <Figure label="The lab can still give">{lab && formatCredits(lab.balance)}</Figure>
      </dl>
    </section>
  );
}

/** A project's credits, with the lab's balance it can draw on. */
export function ProjectCredits({
  vlabId,
  projectId,
  labName,
  readOnly = false,
}: {
  vlabId: string;
  projectId: string;
  labName: string;
  readOnly?: boolean;
}) {
  const { data, error } = useLabCredits(vlabId);
  const project = data?.find(({ id }) => id === projectId);

  return match({ data, project, error })
    .when(
      () => isNotFound(error) || (data && !project),
      () => <p className={CARD_CLASS}>No credits account for this project.</p>
    )
    .with({ data: P.nonNullable, project: P.nonNullable }, (found) => (
      <CreditsCard
        accounts={found.data}
        project={found.project}
        labName={labName}
        readOnly={readOnly}
      />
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
    <SummaryCard
      title="Recent jobs"
      link={{ href: tabHref(pathname, 'usage'), label: 'Open the usage' }}
    >
      <Loaded query={query} what="the recent jobs">
        {({ data }) =>
          data.length ? (
            <SummaryList>
              {data.map((job) => (
                <SummaryRow
                  key={job.id}
                  title={
                    <AdminLink
                      kind="accountingJob"
                      id={job.id}
                      label={job.name || undefined}
                      className="truncate"
                    />
                  }
                  detail={formatDateTime(job.started_at)}
                  end={<JobPhasePill job={job} />}
                />
              ))}
            </SummaryList>
          ) : (
            <p className="text-neutral-4 text-sm">No jobs yet.</p>
          )
        }
      </Loaded>
    </SummaryCard>
  );
}
