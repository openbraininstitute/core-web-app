'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';

import { Button } from '@/ui/molecules/button';

import { adminQueryKeys } from '../../../query-keys';
import { Detail } from '../../../shared/detail-list';
import { formatDateTime } from '../../../shared/format';
import { Loaded } from '../../../shared/load-state';
import { CopyIdButton } from '../../../shared/page-header';
import { Sheet } from '../../../shared/sheet';
import { AdminLink, adminHref } from '../../../shell/admin-link';
import { CapabilityGate } from '../../../shell/capability-gate';
import { getJob } from '../api';
import { MOVEMENT_NAMES, splitLedgers, sumCredits } from '../helpers';
import { Credits, JobPhasePill } from './cells';
import { RefundJob } from './refund-job';

import type { TAccountingJobDetail, TProjectName } from '../types';

const jobTitle = (job: { id: string; name: string | null }) =>
  job.name || `Job ${job.id.slice(0, 8)}`;

function JobFacts({ job, names }: { job: TAccountingJobDetail; names: Map<string, TProjectName> }) {
  return (
    <dl className="grid grid-cols-[8rem_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
      <Detail label="Status">
        <JobPhasePill job={job} />
      </Detail>
      <Detail label="Service">{job.service_subtype}</Detail>
      <Detail label="Project">
        <AdminLink kind="project" id={job.proj_id} label={names.get(job.proj_id)?.name} />
      </Detail>
      <Detail label="User">{job.user_id && <AdminLink kind="user" id={job.user_id} />}</Detail>
      <Detail label="Charged">
        <Credits amount={job.total_charged} />
      </Detail>
      <Detail label="Refunded">
        <Credits amount={job.total_refunded} />
      </Detail>
      <Detail label="Still held">
        <Credits amount={job.remaining_reservation} />
      </Detail>
      <Detail label="Started">{formatDateTime(job.started_at)}</Detail>
      <Detail label="Finished">{formatDateTime(job.finished_at)}</Detail>
      <Detail label="Cancelled">{formatDateTime(job.cancelled_at)}</Detail>
    </dl>
  );
}

function JobMovements({ job }: { job: TAccountingJobDetail }) {
  if (!job.journal.length) return null;

  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-primary-9 font-semibold">Movements, oldest first</h3>
      <ul className="flex flex-col text-sm">
        {job.journal.map((entry) => (
          <li
            key={entry.id}
            className="border-neutral-2 flex items-center justify-between gap-3 border-t py-1.5"
          >
            <span className="flex min-w-0 flex-col leading-tight">
              <span className="text-primary-9">{MOVEMENT_NAMES[entry.transaction_type]}</span>
              <span className="text-neutral-4">{formatDateTime(entry.transaction_datetime)}</span>
            </span>
            <Credits
              amount={sumCredits(splitLedgers(entry.ledgers).credited.map(({ amount }) => amount))}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

function OpenJobSheet({
  jobId,
  names,
  onClose,
}: {
  jobId: string;
  names: Map<string, TProjectName>;
  onClose: () => void;
}) {
  const query = useQuery({
    queryKey: adminQueryKeys.accountingJob(jobId),
    queryFn: ({ signal }) => getJob(jobId, signal),
  });
  const job = query.data;

  return (
    <Sheet
      open
      onClose={onClose}
      kind="Job"
      title={job ? jobTitle(job) : `Job ${jobId.slice(0, 8)}`}
      titleExtra={<CopyIdButton id={jobId} />}
      actions={
        <>
          {job && (
            <CapabilityGate need="accounting.write">
              <RefundJob job={job} />
            </CapabilityGate>
          )}
          <Button rounded variant="outline" size="sm" asChild>
            <Link href={adminHref('accountingJob', jobId)} prefetch={false}>
              Open the job page
            </Link>
          </Button>
        </>
      }
    >
      <Loaded query={query} what="the job">
        {(loaded) => (
          <div className="flex flex-col gap-5">
            <JobFacts job={loaded} names={names} />
            <JobMovements job={loaded} />
          </div>
        )}
      </Loaded>
    </Sheet>
  );
}

/** The job named by `?job=`, over the list; closing it goes back. */
export function JobSheet({
  jobId,
  names,
  onClose,
}: {
  jobId: string | null;
  names: Map<string, TProjectName>;
  onClose: () => void;
}) {
  return jobId ? <OpenJobSheet jobId={jobId} names={names} onClose={onClose} /> : null;
}
