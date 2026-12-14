'use client';

import { queryOptions, skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import { Input } from 'antd';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { match, P } from 'ts-pattern';

import { cn } from '@/utils/css-class';

import { adminQueryKeys } from '../../../query-keys';
import { errorReason } from '../../../shared/errors';
import { Loaded } from '../../../shared/load-state';
import { StatusPill } from '../../../shared/status-pill';
import { AdminLink, adminHref } from '../../../shell/admin-link';
import { lookUpIds } from '../api/admin';
import { parseLabSearch } from '../helpers';
import { LabSearchKind } from '../types';

import type { ReactNode } from 'react';
import type { TIdMatches } from '../api/admin-types';
import type { TIdSearch, TLabSearch, TSearchInputProps } from '../types';

const isIdSearch = (search: TLabSearch): search is TIdSearch => 'labId' in search;

const matchesQuery = (search: TLabSearch) => {
  const ids = isIdSearch(search) ? search : null;
  return queryOptions({
    queryKey: adminQueryKeys.idLookup(ids?.labId ?? null, ids?.projectId ?? null),
    queryFn: ids ? ({ signal }) => lookUpIds(ids.labId, ids.projectId, signal) : skipToken,
  });
};

const hitHref = ({ lab, project }: TIdMatches) =>
  match({ lab, project })
    .with({ project: P.nonNullable }, ({ project: found }) => adminHref('project', found.id))
    .with({ lab: P.nonNullable }, ({ lab: found }) => adminHref('vlab', found.id))
    .otherwise(() => null);

const what = (search: TIdSearch) => (search.kind === LabSearchKind.Link ? 'this link' : 'this id');

function Hit({
  label,
  kind,
  entity,
  detail,
}: {
  label: string;
  kind: Parameters<typeof adminHref>[0];
  entity: { id: string; name: string; deleted: boolean };
  detail?: string | null;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className="text-neutral-4 w-24 shrink-0">{label}</span>
      <AdminLink kind={kind} id={entity.id} label={<b>{entity.name}</b>} />
      {detail && <span className="text-neutral-4 truncate">{detail}</span>}
      {entity.deleted && <StatusPill tone="bad">Deleted</StatusPill>}
    </div>
  );
}

function LinkGap({ what, error }: { what: string; error: unknown }) {
  return (
    <p className="text-neutral-4">
      {error
        ? `Couldn't load the ${what} in this link. ${errorReason(error)}`
        : `No ${what} has the id in this link.`}
    </p>
  );
}

function Found({
  matches: { lab, project, labError, projectError },
  search,
}: {
  matches: TIdMatches;
  search: TIdSearch;
}) {
  if (!lab && !project) {
    return (
      <p className="text-neutral-4">
        No virtual lab or project has{' '}
        {search.kind === LabSearchKind.Link ? 'the ids in this link' : 'this id'}.
      </p>
    );
  }
  const link = search.kind === LabSearchKind.Link;
  return (
    <>
      {lab && <Hit label="Virtual lab" kind="vlab" entity={lab} />}
      {!lab && link && search.labId && <LinkGap what="virtual lab" error={labError} />}
      {project && (
        <Hit
          label="Project"
          kind="project"
          entity={project}
          detail={project.virtual_lab_name && `in ${project.virtual_lab_name}`}
        />
      )}
      {!project && link && search.projectId && <LinkGap what="project" error={projectError} />}
    </>
  );
}

function Matches({
  search,
  found,
}: {
  search: TLabSearch;
  found: { data: TIdMatches | undefined; error: unknown };
}) {
  return match(search)
    .with({ kind: LabSearchKind.Name }, () => null)
    .with({ kind: LabSearchKind.BadLink }, () => (
      <p className="text-neutral-4 p-5">This link has no virtual lab or project in it.</p>
    ))
    .with({ kind: P.union(LabSearchKind.Id, LabSearchKind.Link) }, (idSearch) => (
      <Loaded query={found} what={what(idSearch)}>
        {(matches) => (
          <div className="flex flex-col gap-2 p-5">
            <Found matches={matches} search={idSearch} />
          </div>
        )}
      </Loaded>
    ))
    .exhaustive();
}

/** A name search box that also finds a lab or project from a pasted id or link. */
export function useSearchBox({
  initial = '',
  placeholder,
  className,
  onNameSearch,
}: TSearchInputProps): { input: ReactNode; matches: ReactNode } {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [text, setText] = useState(initial);
  const search = parseLabSearch(text);
  const found = useQuery(matchesQuery(search));

  const openHit = async (idSearch: TIdSearch) => {
    const hits = await queryClient.ensureQueryData(matchesQuery(idSearch)).catch(() => null);
    const href = hits && hitHref(hits);
    if (href) router.push(href);
  };

  const submit = (value: string) =>
    match(parseLabSearch(value))
      .with({ kind: LabSearchKind.Name }, ({ query }) => onNameSearch(query))
      .with({ kind: LabSearchKind.BadLink }, () => undefined)
      .with({ kind: P.union(LabSearchKind.Id, LabSearchKind.Link) }, openHit)
      .exhaustive();

  return {
    input: (
      <Input.Search
        allowClear
        value={text}
        placeholder={placeholder}
        onChange={(event) => setText(event.target.value)}
        onSearch={submit}
        className={className}
        data-testid="admin-search-box"
      />
    ),
    matches: search.kind !== LabSearchKind.Name && (
      <div
        className="border-neutral-2 rounded-lg border bg-white"
        data-testid="admin-search-matches"
      >
        <Matches search={search} found={found} />
      </div>
    ),
  };
}

export function SearchBox({ className, ...props }: TSearchInputProps) {
  const { input, matches } = useSearchBox(props);
  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {input}
      {matches}
    </div>
  );
}
