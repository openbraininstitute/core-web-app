'use client';

import Link from 'next/link';
import { parseAsString, useQueryState } from 'nuqs';

import { adminQueryKeys } from '../../../query-keys';
import { useDayRange } from '../../../shared/day';
import { formatDateTime } from '../../../shared/format';
import { AdminPagedGrid, pagedSource } from '../../../shared/grid';
import { AdminLink, adminHref } from '../../../shell/admin-link';
import { listJobs } from '../api';
import { dayBounds, JOB_STATUS_OPTIONS, SUBTYPE_OPTIONS } from '../helpers';
import { AccountingFilter } from '../types';
import { JobPhasePill } from './cells';
import { useOptionFilter } from './filters';
import { JobSheet } from './job-sheet';
import { useLabProjectNames } from './queries';

import type { MouseEvent } from 'react';
import type { ISimpleColumn } from '@/features/data-grid/presets/simple-grid';
import type { TAccountingJob, TJobFilters } from '../types';

const JOBS_SOURCE = pagedSource(listJobs);

/** The query params the Usage tab owns. */
export const USAGE_PARAMS = [AccountingFilter.Project, 'subtype', 'status', 'from', 'to', 'job'];

const plainClick = (event: MouseEvent) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

function JobName({ job, onOpen }: { job: TAccountingJob; onOpen: (id: string) => void }) {
  return (
    <span className="flex min-w-0 flex-col leading-tight">
      <Link
        href={adminHref('accountingJob', job.id)}
        prefetch={false}
        onClick={(event) => {
          if (!plainClick(event)) return;
          event.preventDefault();
          onOpen(job.id);
        }}
        className="text-primary-9 max-w-full self-start truncate font-semibold hover:underline"
      >
        {job.name || `${job.id.slice(0, 8)}…`}
      </Link>
      <span className="text-neutral-4 truncate text-sm">{job.service_subtype}</span>
    </span>
  );
}

/** A lab's or a project's jobs; a job opens in a drawer over the list. */
export function UsageTab({ vlabId, projectId }: { vlabId: string; projectId?: string }) {
  const names = useLabProjectNames(vlabId);
  const [jobId, setJobId] = useQueryState(
    'job',
    parseAsString.withOptions({ shallow: true, history: 'push' })
  );
  const project = useOptionFilter({
    key: AccountingFilter.Project,
    placeholder: 'Any project',
    options: [...names].map(([id, { name }]) => ({ value: id, label: name })),
    loose: true,
  });
  const subtype = useOptionFilter({
    key: 'subtype',
    placeholder: 'Any service',
    options: SUBTYPE_OPTIONS,
  });
  const status = useOptionFilter({
    key: 'status',
    placeholder: 'Any status',
    options: JOB_STATUS_OPTIONS,
    width: 'w-40!',
  });
  const range = useDayRange();
  const bounds = dayBounds(range.from, range.to);

  const columns: Array<ISimpleColumn<TAccountingJob>> = [
    {
      id: 'job',
      header: 'Job',
      width: { flex: 2, minWidth: 220 },
      renderCell: (job) => <JobName job={job} onOpen={setJobId} />,
    },
    ...(projectId
      ? []
      : [
          {
            id: 'project',
            header: 'Project',
            width: { flex: 1, minWidth: 160 },
            renderCell: (job: TAccountingJob) => (
              <AdminLink
                kind="project"
                id={job.proj_id}
                label={names.get(job.proj_id)?.name}
                className="truncate"
              />
            ),
          },
        ]),
    {
      id: 'status',
      header: 'Status',
      width: { width: 120 },
      renderCell: (job) => <JobPhasePill job={job} />,
    },
    {
      id: 'started_at',
      header: 'Started',
      width: { width: 170 },
      getValue: (job) => formatDateTime(job.started_at),
    },
    {
      id: 'ended',
      header: 'Ended',
      width: { width: 170 },
      getValue: (job) => formatDateTime(job.finished_at ?? job.cancelled_at),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        {!projectId && project.control}
        {subtype.control}
        {status.control}
        {range.control}
      </div>
      <AdminPagedGrid<TAccountingJob>
        what="jobs"
        columns={columns}
        getRowId={(job) => `${job.id}:${job.updated_at}`}
        dataSource={JOBS_SOURCE}
        queryKey={adminQueryKeys.accountingLabJobs(vlabId)}
        params={
          {
            vlab_id: vlabId,
            proj_id: projectId ?? project.value,
            service_subtype: subtype.value,
            status: status.value,
            started_after: bounds.after,
            started_before: bounds.before,
          } satisfies TJobFilters
        }
      />
      <p className="text-neutral-4 text-sm">The dates filter on when a job started.</p>
      <JobSheet
        jobId={jobId}
        names={names}
        onClose={() => setJobId(null, { history: 'replace' })}
      />
    </div>
  );
}
