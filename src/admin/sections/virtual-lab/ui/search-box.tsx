'use client';

import { queryOptions, skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import { Input } from 'antd';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { match, P } from 'ts-pattern';

import { cn } from '@/utils/css-class';

import { adminQueryKeys } from '../../../query-keys';
import { Loaded } from '../../../shared/load-state';
import { StatusPill } from '../../../shared/status-pill';
import { AdminLink, adminHref } from '../../../shell/admin-link';
import { lookUpIds } from '../api/admin';
import { parseLabSearch } from '../helpers';
import { LabSearchKind } from '../types';

import type { ReactNode } from 'react';
import type { TIdMatches } from '../api/admin-types';
import type { TLabSearch, TSearchInputProps } from '../types';

const matchesQuery = (search: TLabSearch) => {
  const ids = 'labId' in search ? search : null;
  return queryOptions({
    queryKey: adminQueryKeys.idLookup(ids?.labId ?? '', ids?.projectId ?? null),
    queryFn: ids ? ({ signal }) => lookUpIds(ids.labId, ids.projectId, signal) : skipToken,
  });
};

const hitHref = ({ lab, project }: TIdMatches) =>
  match({ lab, project })
    .with({ lab: P.nonNullable }, ({ lab: found }) => adminHref('vlab', found.id))
    .with({ project: P.nonNullable }, ({ project: found }) => adminHref('project', found.id))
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

function Found({ matches: { lab, project }, link }: { matches: TIdMatches; link: boolean }) {
  if (!lab && !project) {
    return (
      <p className="text-neutral-4">
        No virtual lab or project has {link ? 'the ids in this link' : 'this id'}.
      </p>
    );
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

/** A name search box that also finds a lab or project from a pasted id or app link. */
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

  const submit = async (value: string) => {
    const submitted = parseLabSearch(value);
    if (submitted.kind === LabSearchKind.Name) {
      onNameSearch(submitted.query);
      return;
    }
    if (submitted.kind === LabSearchKind.BadLink) return;
    const hits = await queryClient.ensureQueryData(matchesQuery(submitted)).catch(() => null);
    const href = hits && hitHref(hits);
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
        {search.kind === LabSearchKind.BadLink ? (
          <p className="text-neutral-4">This link has no virtual lab in it.</p>
        ) : (
          <Loaded query={found} what="this id">
            {(matches) => <Found matches={matches} link={search.kind === LabSearchKind.Link} />}
          </Loaded>
        )}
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
