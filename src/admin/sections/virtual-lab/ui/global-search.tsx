'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { useState } from 'react';

import { adminQueryKeys } from '../../../query-keys';
import { LoadFailure } from '../../../shared/load-state';
import { adminHref } from '../../../shell/admin-link';
import { listLabs, listProjects, searchUsers } from '../api/admin';
import { useSearchBox } from './search-box';
import { userDisplayName } from './user-roles';

const RESULT_LIMIT = 8;

type Hit = { id: string; title: string; detail?: string | null };

function SearchGroup({
  title,
  kind,
  query,
  search,
}: {
  title: string;
  kind: Parameters<typeof adminHref>[0];
  query: string;
  search: (signal: AbortSignal) => Promise<Hit[]>;
}) {
  const { data: hits, error } = useQuery({
    queryKey: [...adminQueryKeys.search(query), kind],
    queryFn: ({ signal }) => search(signal),
  });

  return (
    <section className="border-neutral-2 flex min-w-0 flex-col gap-1 rounded-lg border bg-white p-4">
      <h2 className="text-primary-9 mb-1 font-semibold">{title}</h2>
      {error && <LoadFailure error={error} what={title.toLowerCase()} />}
      {!hits && !error && <p className="text-neutral-4">Searching</p>}
      {hits?.length === 0 && <p className="text-neutral-4">Nothing found</p>}
      {hits?.map(({ id, title: hitTitle, detail }) => (
        <Link
          key={id}
          href={adminHref(kind, id)}
          className="hover:bg-neutral-1 flex flex-col rounded px-2 py-1.5 leading-tight"
        >
          <span className="text-primary-9 truncate font-semibold">{hitTitle}</span>
          {detail && <span className="text-neutral-4 truncate text-sm">{detail}</span>}
        </Link>
      ))}
    </section>
  );
}

export function GlobalSearch() {
  const [query, setQuery] = useState('');
  const params = { query, page_size: RESULT_LIMIT };
  const { input, matches } = useSearchBox({
    placeholder: 'Search virtual labs, projects and users, or paste a lab or project id or link',
    className: 'max-w-xl',
    onNameSearch: setQuery,
  });

  return (
    <div className="flex flex-col gap-3">
      {input}
      {matches}
      {query && !matches && (
        <div className="grid grid-cols-3 gap-4">
          <SearchGroup
            title="Virtual labs"
            kind="vlab"
            query={query}
            search={async (signal) =>
              (await listLabs(params, signal)).data.map((lab) => ({
                id: lab.id,
                title: lab.name,
                detail: lab.reference_email,
              }))
            }
          />
          <SearchGroup
            title="Projects"
            kind="project"
            query={query}
            search={async (signal) =>
              (await listProjects(params, signal)).data.map((project) => ({
                id: project.id,
                title: project.name,
                detail: project.virtual_lab_name,
              }))
            }
          />
          <SearchGroup
            title="Users"
            kind="user"
            query={query}
            search={async (signal) =>
              (await searchUsers(params, signal)).data.map((user) => ({
                id: user.id,
                title: userDisplayName(user),
                detail: user.email,
              }))
            }
          />
        </div>
      )}
    </div>
  );
}
