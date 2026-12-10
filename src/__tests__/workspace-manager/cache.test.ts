import { gql, InMemoryCache } from '@apollo/client';
import { describe, expect, it } from 'vitest';

import { typePolicies } from '@/api/workspace-manager/cache';

const newCache = () => new InMemoryCache({ typePolicies });

const LAB_PROJECTS = gql`
  query LabProjects($uuid: UUID!, $offset: Int!, $limit: Int!, $filter: ProjectFilter) {
    virtualLab(uuid: $uuid) {
      uuid
      projects(offset: $offset, limit: $limit, filter: $filter) {
        items {
          uuid
          name
        }
        pageInfo {
          offset
          limit
          hasNextPage
        }
      }
    }
  }
`;

const lab = (
  projects: Array<{ uuid: string; name: string }>,
  offset: number,
  limit: number,
  hasNextPage: boolean
) => ({
  virtualLab: {
    __typename: 'VirtualLab',
    uuid: 'lab-1',
    projects: {
      __typename: 'ProjectPage',
      items: projects.map((p) => ({ __typename: 'Project', ...p })),
      pageInfo: { __typename: 'PageInfo', offset, limit, hasNextPage },
    },
  },
});

const p = (n: number) => ({ uuid: `p-${n}`, name: `Project ${n}` });

function writePage(
  cache: InMemoryCache,
  offset: number,
  limit: number,
  rows: number[],
  hasNextPage: boolean,
  filter?: object
) {
  cache.writeQuery({
    query: LAB_PROJECTS,
    variables: { uuid: 'lab-1', offset, limit, filter },
    data: lab(rows.map(p), offset, limit, hasNextPage),
  });
}

function readPage(cache: InMemoryCache, offset: number, limit: number, filter?: object) {
  return cache.readQuery<ReturnType<typeof lab>>({
    query: LAB_PROJECTS,
    variables: { uuid: 'lab-1', offset, limit, filter },
  })?.virtualLab.projects;
}

const names = (page: ReturnType<typeof readPage>) => page?.items.map((i) => i.uuid);

describe('entity keys', () => {
  it('keys labs and projects by uuid, so virtualLab(uuid:) is a cache hit', () => {
    const cache = newCache();
    writePage(cache, 0, 2, [1, 2], false);

    expect(cache.identify({ __typename: 'Project', uuid: 'p-1' })).toBe('Project:{"uuid":"p-1"}');
    // A query that never ran answers from the normalized lab.
    const read = cache.readQuery<{ virtualLab: { uuid: string } }>({
      query: gql`
        query OneLab($uuid: UUID!) {
          virtualLab(uuid: $uuid) {
            uuid
          }
        }
      `,
      variables: { uuid: 'lab-1' },
    });
    expect(read?.virtualLab.uuid).toBe('lab-1');
  });

  it('keeps a member per lab or project: one user, two roles', () => {
    const cache = newCache();
    const query = gql`
      query Members($uuid: UUID!) {
        project(uuid: $uuid) {
          uuid
          members(offset: 0, limit: 20) {
            items {
              userId
              role
            }
            pageInfo {
              hasNextPage
            }
          }
        }
      }
    `;
    const write = (uuid: string, role: string) =>
      cache.writeQuery({
        query,
        variables: { uuid },
        data: {
          project: {
            __typename: 'Project',
            uuid,
            members: {
              __typename: 'MemberPage',
              items: [{ __typename: 'Member', userId: 'u-1', role }],
              pageInfo: { __typename: 'PageInfo', hasNextPage: false },
            },
          },
        },
      });
    write('p-1', 'ADMIN');
    write('p-2', 'MEMBER');

    const role = (uuid: string) =>
      cache.readQuery<{ project: { members: { items: Array<{ role: string }> } } }>({
        query,
        variables: { uuid },
      })?.project.members.items[0]?.role;
    expect(role('p-1')).toBe('ADMIN');
    expect(role('p-2')).toBe('MEMBER');
  });
});

describe('offsetPage', () => {
  it('accepts a list selected without pageInfo and does not cut it', () => {
    const cache = newCache();
    const query = gql`
      query NoPageInfo($uuid: UUID!) {
        virtualLab(uuid: $uuid) {
          uuid
          projects(offset: 0, limit: 2) {
            items {
              uuid
              name
            }
          }
        }
      }
    `;
    writePage(cache, 0, 2, [1, 2], true);
    writePage(cache, 2, 2, [3, 4], true);
    cache.writeQuery({
      query,
      variables: { uuid: 'lab-1' },
      data: {
        virtualLab: {
          __typename: 'VirtualLab',
          uuid: 'lab-1',
          projects: {
            __typename: 'ProjectPage',
            items: [1, 2].map((n) => ({ __typename: 'Project', ...p(n) })),
          },
        },
      },
    });
    // Rows 3 and 4 survive: a page without pageInfo does not say the list ended.
    expect(names(readPage(cache, 0, 4))).toEqual(['p-1', 'p-2', 'p-3', 'p-4']);
  });

  it('merges pages into one list and reads any slice of it', () => {
    const cache = newCache();
    writePage(cache, 0, 2, [1, 2], true);
    writePage(cache, 2, 2, [3, 4], false);

    expect(names(readPage(cache, 0, 2))).toEqual(['p-1', 'p-2']);
    expect(names(readPage(cache, 2, 2))).toEqual(['p-3', 'p-4']);
    // "Load more": the query grew its limit after fetchMore; served from the cache.
    expect(names(readPage(cache, 0, 4))).toEqual(['p-1', 'p-2', 'p-3', 'p-4']);
    expect(readPage(cache, 0, 4)?.pageInfo.hasNextPage).toBe(false);
  });

  it('reads past the known end as the rows that exist, with no next page', () => {
    const cache = newCache();
    writePage(cache, 0, 2, [1, 2], true);
    writePage(cache, 2, 2, [3], false);

    const page = readPage(cache, 0, 20);
    expect(names(page)).toEqual(['p-1', 'p-2', 'p-3']);
    expect(page?.pageInfo.hasNextPage).toBe(false);
  });

  it('misses (so Apollo fetches) when a row in the range was never loaded', () => {
    const cache = newCache();
    writePage(cache, 0, 2, [1, 2], true);

    expect(readPage(cache, 2, 2)).toBeUndefined();
    expect(readPage(cache, 0, 4)).toBeUndefined();
    expect(readPage(cache, 0, 2)?.pageInfo.hasNextPage).toBe(true);
  });

  it('drops stale rows when a last page comes back shorter', () => {
    const cache = newCache();
    writePage(cache, 0, 20, [1, 2, 3], false);
    writePage(cache, 0, 20, [1, 3], false); // project 2 was deleted

    expect(names(readPage(cache, 0, 20))).toEqual(['p-1', 'p-3']);
  });

  it('keeps one list per filter', () => {
    const cache = newCache();
    writePage(cache, 0, 2, [1, 2], false, { query: 'a' });
    writePage(cache, 0, 2, [9], false, { query: 'b' });

    expect(names(readPage(cache, 0, 2, { query: 'a' }))).toEqual(['p-1', 'p-2']);
    expect(names(readPage(cache, 0, 2, { query: 'b' }))).toEqual(['p-9']);
  });
});
