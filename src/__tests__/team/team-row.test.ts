import { InMemoryCache } from '@apollo/client';
import { describe, expect, it } from 'vitest';

import { typePolicies } from '@/api/workspace-manager/cache';
import { getFragmentData } from '@/api/workspace-manager/gql';
import { ProjectTeamDocument, TeamMemberFragmentDoc } from '@/api/workspace-manager/gql/graphql';
import { editMembers } from '@/ui/segments/project/team/team-row';

const variables = { virtualLabUuid: 'lab-1', projectUuid: 'p-1' };
const member = (userId: string, role: 'ADMIN' | 'MEMBER') => ({
  __typename: 'Member' as const,
  userId,
  username: userId,
  email: `${userId}@x.org`,
  firstName: null,
  lastName: null,
  role,
});
const page = <T>(items: T[]) => ({
  items,
  pageInfo: { __typename: 'PageInfo', hasNextPage: false },
});

function seed() {
  const cache = new InMemoryCache({ typePolicies });
  cache.writeQuery({
    query: ProjectTeamDocument,
    variables,
    data: {
      project: {
        __typename: 'Project',
        uuid: 'p-1',
        ownerId: 'a',
        members: {
          __typename: 'MemberPage',
          ...page([member('a', 'ADMIN'), member('b', 'MEMBER')]),
        },
        invites: { __typename: 'InvitePage', ...page([]) },
      },
      virtualLab: {
        __typename: 'VirtualLab',
        uuid: 'lab-1',
        ownerId: 'a',
        members: { __typename: 'MemberPage', ...page([member('a', 'ADMIN')]) },
      },
    } as never,
  });
  return cache;
}

const read = (cache: InMemoryCache) =>
  getFragmentData(
    TeamMemberFragmentDoc,
    cache.readQuery({ query: ProjectTeamDocument, variables })?.project?.members.items ?? []
  );

describe('editMembers', () => {
  it('sets a role in the cached page', () => {
    const cache = seed();
    cache.modify({
      id: cache.identify({ __typename: 'Project', uuid: 'p-1' }),
      fields: { members: editMembers('b', { role: 'ADMIN' }) },
    });
    expect(read(cache).map((m) => [m.userId, m.role])).toEqual([
      ['a', 'ADMIN'],
      ['b', 'ADMIN'],
    ]);
  });

  it('removes a row and the page is still read from the cache', () => {
    const cache = seed();
    cache.modify({
      id: cache.identify({ __typename: 'Project', uuid: 'p-1' }),
      fields: { members: editMembers('b', { remove: true }) },
    });
    expect(read(cache).map((m) => m.userId)).toEqual(['a']);
  });
});
