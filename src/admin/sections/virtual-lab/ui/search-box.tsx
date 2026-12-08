'use client';

import { queryOptions, skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import { Input } from 'antd';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { match, P } from 'ts-pattern';

import { cn } from '@/utils/css-class';

import { adminQueryKeys } from '../../../query-keys';
import { LoadFailure } from '../../../shared/load-state';
import { StatusPill } from '../../../shared/status-pill';
import { AdminLink, adminHref } from '../../../shell/admin-link';
import { lookUpIds } from '../api/admin';
import { idLookup, parseLabSearch } from '../helpers';
import { LabSearchKind } from '../types';

import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import type { TIdLookup, TLabSearch } from '../types';

type TFound = Awaited<ReturnType<typeof lookUpIds>>;

const lookupQuery = (lookup: TIdLookup | null) =>
  queryOptions({
    queryKey: adminQueryKeys.idLookup(lookup?.labId ?? '', lookup?.projectId ?? null),
    queryFn: lookup ? ({ signal }) => lookUpIds(lookup, signal) : skipToken,
  });

const soleHref = (found: TFound) =>
  match(found)
    .with({ lab: P.nonNullable, project: null }, ({ lab }) => adminHref('vlab', lab.id))
    .with({ lab: null, project: P.nonNullable }, ({ project }) => adminHref('project', project.id))
    .otherwise(() => null);

function Hit({
  label,
  kind,
  entity,
  detail,
}: {
  label: string;
  kind: 'vlab' | 'project';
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

function Found({ found: { lab, project }, search }: { found: TFound; search: TLabSearch }) {
  if (!lab && !project) {
    const what = search.kind === LabSearchKind.Link ? 'the ids in this link' : 'this id';
    return <p className="text-neutral-4">No virtual lab or project has {what}.</p>;
  }
  return (
    <>
      {lab && <Hit label="Virtual lab" kind="vlab" entity={lab} />}
      {project && (
        <Hit
          label="Project"
          kind="project"
          entity={project}
          detail={project.virtual_lab_name && `in ${project.virtual_lab_name}`}
        />
      )}
    </>
  );
}

function Matches({ search, found }: { search: TLabSearch; found: UseQueryResult<TFound> }) {
  return match({ search, found })
    .with({ search: { kind: LabSearchKind.BadLink } }, () => (
      <p className="text-neutral-4">This link has no virtual lab in it.</p>
    ))
    .with({ found: { error: P.nonNullable } }, ({ found: { error } }) => (
      <LoadFailure error={error} what="this id" />
    ))
    .with({ found: { data: P.nonNullable } }, ({ found: { data } }) => (
      <Found found={data} search={search} />
    ))
    .otherwise(() => <p className="text-neutral-4">Looking up the id</p>);
}

type TSearchBoxProps = {
  initial?: string;
  placeholder: string;
  className?: string;
  onNameSearch: (query: string) => void;
};

/** A name search box that also finds a lab or project from a pasted id or app link. */
export function useSearchBox({
  initial = '',
  placeholder,
  className,
  onNameSearch,
}: TSearchBoxProps): { input: ReactNode; matches: ReactNode } {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [text, setText] = useState(initial);
  const search = parseLabSearch(text);
  const found = useQuery(lookupQuery(idLookup(search)));

  const submit = async (value: string) => {
    const submitted = parseLabSearch(value);
    if (submitted.kind === LabSearchKind.Name) {
      onNameSearch(submitted.query);
      return;
    }
    const lookup = idLookup(submitted);
    if (!lookup) return;
    const hits = await queryClient.ensureQueryData(lookupQuery(lookup)).catch(() => null);
    if (!hits) return;
    const href =
      submitted.kind === LabSearchKind.Link
        ? hits.lab && adminHref('vlab', hits.lab.id)
        : soleHref(hits);
    if (href) router.push(href);
  };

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
        className="border-neutral-2 flex flex-col gap-2 rounded-lg border bg-white p-3"
        data-testid="admin-search-matches"
      >
        <Matches search={search} found={found} />
      </div>
    ),
  };
}

export function SearchBox({ className, ...props }: TSearchBoxProps) {
  const { input, matches } = useSearchBox(props);
  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {input}
      {matches}
    </div>
  );
}
