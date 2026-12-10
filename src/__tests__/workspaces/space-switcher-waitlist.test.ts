import { InMemoryCache } from '@apollo/client';
import { describe, expect, it } from 'vitest';

import { typePolicies } from '@/api/workspace-manager/cache';
import { forgetWaitlist } from '@/ui/segments/workspaces/space-switcher/item';

describe('forgetWaitlist', () => {
  it("drops the project's WAITLISTED role and the caller's memberships, nothing else", () => {
    const cache = new InMemoryCache({ typePolicies });
    // Reachable from the root, so gc keeps the entities and only the evicted fields go.
    cache.restore({
      ROOT_QUERY: {
        __typename: 'Query',
        'project({"uuid":"p1"})': { __ref: 'Project:{"uuid":"p1"}' },
        viewer: { __ref: 'Viewer:{}' },
      },
      'Project:{"uuid":"p1"}': {
        __typename: 'Project',
        uuid: 'p1',
        name: 'P',
        viewerRole: 'WAITLISTED',
      },
      'Viewer:{}': {
        __typename: 'Viewer',
        uuid: 'u1',
        memberships: { __typename: 'UserMemberships', groups: [] },
      },
    });

    forgetWaitlist(cache, 'p1');

    const data = cache.extract() as Record<string, Record<string, unknown>>;
    expect(data['Project:{"uuid":"p1"}']).toEqual({ __typename: 'Project', uuid: 'p1', name: 'P' });
    expect(data['Viewer:{}']).toEqual({ __typename: 'Viewer', uuid: 'u1' });
  });
});
