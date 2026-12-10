import { describe, expect, it } from 'vitest';

import { WorkspaceApiError } from '@/api/workspace-manager/errors';
import {
  getLinkedEntityId,
  listFallbackWorkspaces,
  needsFallback,
  readSharedLink,
  resolveSharedLinkDestination,
  shouldRehome,
} from '@/features/shared-links/helpers';

import type { TRole, TViewerMembershipsFragment } from '@/api/workspace-manager/gql/graphql';

const ROOT = '/app/virtual-lab';
const LINK_VLAB = 'vlab-link';
const LINK_PROJECT = 'proj-link';
const MY_VLAB = 'vlab-mine';
const MY_PROJECT = 'proj-mine';
const RECENT_VLAB = 'vlab-recent';
const RECENT_PROJECT = 'proj-recent';
const ENTITY_ID = 'entity-1';

type TProjectMembership = TViewerMembershipsFragment['projects'][number];

const projectGroup = (
  virtualLabId: string,
  projectId: string,
  role: TRole = 'MEMBER'
): TProjectMembership => ({
  __typename: 'UserProjectMembership',
  projectUuid: projectId,
  virtualLabUuid: virtualLabId,
  role,
});

const groupsOf = (...projects: TProjectMembership[]): TViewerMembershipsFragment => ({
  __typename: 'UserMemberships',
  groups: projects.map((p) => `proj/${p.virtualLabUuid}/${p.projectUuid}/${p.role}`),
  virtualLabs: [],
  projects,
});

const MINE = groupsOf(projectGroup(MY_VLAB, MY_PROJECT));
const MINE_AND_RECENT = groupsOf(
  projectGroup(MY_VLAB, MY_PROJECT),
  projectGroup(RECENT_VLAB, RECENT_PROJECT)
);
const RECENT = { virtualLabUuid: RECENT_VLAB, projectUuid: RECENT_PROJECT };
const LINK = { virtualLabId: LINK_VLAB, projectId: LINK_PROJECT };
const RECENT_WS = { virtualLabId: RECENT_VLAB, projectId: RECENT_PROJECT };
const MY_WS = { virtualLabId: MY_VLAB, projectId: MY_PROJECT };
const destination = (args: Omit<Parameters<typeof resolveSharedLinkDestination>[0], 'exclude'>) =>
  resolveSharedLinkDestination({ ...args, exclude: LINK }).url;
const linkOf = (path: string, search = '') => ({
  pathname: `${ROOT}/${LINK_VLAB}/${LINK_PROJECT}${path}`,
  search,
});

describe('readSharedLink', () => {
  it('accepts a workspace path with its query', () => {
    expect(readSharedLink(`${ROOT}/a/b/data?scope=public`)).toEqual({
      pathname: `${ROOT}/a/b/data`,
      search: '?scope=public',
    });
  });

  it.each([
    null,
    '',
    'https://evil.example/app/virtual-lab/a/b',
    '//evil.example/x',
    '/app/admin',
  ])('rejects %s', (value) => {
    expect(readSharedLink(value)).toBeNull();
  });
});

describe('getLinkedEntityId', () => {
  it.each(['data', 'notebooks', 'workflows'])('reads the id of a %s detail view', (section) => {
    expect(getLinkedEntityId(`${ROOT}/v/p/${section}/view/circuit/${ENTITY_ID}/overview`)).toBe(
      ENTITY_ID
    );
  });

  it.each([
    '/data/browse/entity/circuit',
    '/logbook',
    '/data/view/circuit',
  ])('ignores %s', (path) => {
    expect(getLinkedEntityId(`${ROOT}/v/p${path}`)).toBeNull();
  });
});

describe('getLinkedEntityId / logbook', () => {
  it.each(['/logbook/log-1', '/logbook/log-1/page/page-2'])('reads the log id of %s', (path) => {
    expect(getLinkedEntityId(`${ROOT}/v/p${path}`)).toBe('log-1');
  });

  it('opens a public log on the same page in the recent workspace', () => {
    expect(
      destination({
        link: linkOf('/logbook/log-1/page/page-2'),
        memberships: MINE_AND_RECENT,
        fallback: RECENT_WS,
        entity: { readable: true, isPublic: true, projectId: LINK_PROJECT },
      })
    ).toBe(`${ROOT}/${RECENT_VLAB}/${RECENT_PROJECT}/logbook/log-1/page/page-2`);
  });

  it('opens a private log in the project of the user that owns it', () => {
    expect(
      destination({
        link: linkOf('/logbook/log-1/page/page-2'),
        memberships: MINE_AND_RECENT,
        fallback: RECENT_WS,
        entity: { readable: true, isPublic: false, projectId: MY_PROJECT },
      })
    ).toBe(`${ROOT}/${MY_VLAB}/${MY_PROJECT}/logbook/log-1/page/page-2`);
  });

  it('shows the private-item 403 for a private log outside the user projects', () => {
    expect(
      destination({
        link: linkOf('/logbook/log-1'),
        memberships: MINE,
        fallback: MY_WS,
        entity: { readable: true, isPublic: false, projectId: LINK_PROJECT },
      })
    ).toBe(`${ROOT}/forbidden?reason=private-entity`);
  });
});

describe('listFallbackWorkspaces', () => {
  it('lists the recent workspace first, then the other projects, without duplicates', () => {
    expect(
      listFallbackWorkspaces({
        memberships: groupsOf(
          projectGroup(RECENT_VLAB, RECENT_PROJECT),
          projectGroup(MY_VLAB, MY_PROJECT)
        ),
        recent: RECENT,
        exclude: LINK,
      })
    ).toEqual([RECENT_WS, MY_WS]);
  });

  it('skips a recent workspace the user left', () => {
    expect(listFallbackWorkspaces({ memberships: MINE, recent: RECENT, exclude: LINK })).toEqual([
      MY_WS,
    ]);
  });

  it('skips the workspace the link failed to open', () => {
    const groups = {
      ...groupsOf(projectGroup(MY_VLAB, MY_PROJECT)),
      virtualLabs: [
        {
          __typename: 'UserLabMembership' as const,
          virtualLabUuid: MY_VLAB,
          role: 'MEMBER' as const,
        },
      ],
    };
    expect(
      listFallbackWorkspaces({
        memberships: groups,
        recent: { virtualLabUuid: MY_VLAB, projectUuid: 'no-such-project' },
        exclude: { virtualLabId: MY_VLAB, projectId: 'no-such-project' },
      })
    ).toEqual([MY_WS]);
  });

  it('skips a waitlisted project', () => {
    const groups = groupsOf(projectGroup(MY_VLAB, MY_PROJECT, 'WAITLISTED'));
    expect(listFallbackWorkspaces({ memberships: groups, recent: null, exclude: LINK })).toEqual(
      []
    );
  });
});

describe('needsFallback', () => {
  it.each([
    [null, true],
    [{ readable: true, isPublic: true, projectId: 'p' } as const, true],
    [{ readable: true, isPublic: false, projectId: 'p' } as const, false],
    [{ readable: false } as const, false],
  ])('%j -> %s', (entity, expected) => {
    expect(needsFallback(entity)).toBe(expected);
  });
});

describe('resolveSharedLinkDestination', () => {
  it('names the workspace a redirect leads into, and none for the 403', () => {
    const args = { link: linkOf('/data'), memberships: MINE, fallback: MY_WS, exclude: LINK };
    expect(resolveSharedLinkDestination({ ...args, entity: null }).workspace).toEqual({
      virtualLabId: MY_VLAB,
      projectId: MY_PROJECT,
    });
    expect(
      resolveSharedLinkDestination({ ...args, entity: { readable: false } }).workspace
    ).toBeNull();
  });

  it('opens a public entity on the same page in the recent workspace', () => {
    expect(
      destination({
        link: linkOf(`/data/view/circuit/${ENTITY_ID}/analysis`, '?tab=2'),
        memberships: MINE_AND_RECENT,
        fallback: RECENT_WS,
        entity: { readable: true, isPublic: true, projectId: LINK_PROJECT },
      })
    ).toBe(
      `${ROOT}/${RECENT_VLAB}/${RECENT_PROJECT}/data/view/circuit/${ENTITY_ID}/analysis?tab=2`
    );
  });

  it('opens a private entity in the project of the user that owns it', () => {
    expect(
      destination({
        link: linkOf(`/data/view/circuit/${ENTITY_ID}/overview`),
        memberships: MINE_AND_RECENT,
        fallback: RECENT_WS,
        entity: { readable: true, isPublic: false, projectId: MY_PROJECT },
      })
    ).toBe(`${ROOT}/${MY_VLAB}/${MY_PROJECT}/data/view/circuit/${ENTITY_ID}/overview`);
  });

  it('shows the private-item 403 when the user is not in the entity project', () => {
    expect(
      destination({
        link: linkOf(`/data/view/circuit/${ENTITY_ID}/overview`),
        memberships: MINE,
        fallback: MY_WS,
        entity: { readable: true, isPublic: false, projectId: LINK_PROJECT },
      })
    ).toBe(`${ROOT}/forbidden?reason=private-entity`);
  });

  it('shows the private-item 403 when entitycore refuses the entity', () => {
    expect(
      destination({
        link: linkOf(`/data/view/circuit/${ENTITY_ID}/overview`),
        memberships: MINE,
        fallback: MY_WS,
        entity: { readable: false },
      })
    ).toBe(`${ROOT}/forbidden?reason=private-entity`);
  });

  it('maps a non-entity page with the workspace-switch rules', () => {
    expect(
      destination({
        link: linkOf('/data/browse/entity/circuit', '?scope=public&foo=1'),
        memberships: MINE,
        fallback: MY_WS,
        entity: null,
      })
    ).toBe(`${ROOT}/${MY_VLAB}/${MY_PROJECT}/data/browse/entity/circuit?scope=public`);
  });

  it('shows the workspace 403 for a public entity when no workspace is left to open', () => {
    expect(
      destination({
        link: linkOf(`/data/view/circuit/${ENTITY_ID}/overview`),
        memberships: MINE,
        fallback: null,
        entity: { readable: true, isPublic: true, projectId: LINK_PROJECT },
      })
    ).toBe(`${ROOT}/forbidden?reason=workspace`);
  });

  it('shows the workspace 403 when no fallback workspace exists', () => {
    expect(
      destination({
        link: linkOf('/data'),
        memberships: groupsOf(projectGroup(MY_VLAB, MY_PROJECT, 'WAITLISTED')),
        fallback: null,
        entity: null,
      })
    ).toBe(`${ROOT}/forbidden?reason=workspace`);
  });
});

describe('shouldRehome', () => {
  const base = { workspace: LINK, memberships: MINE, hasProject: true, projectError: null };

  it('lets a member in', () => {
    expect(
      shouldRehome({ ...base, memberships: groupsOf(projectGroup(LINK_VLAB, LINK_PROJECT)) })
    ).toBe(false);
  });

  it('lets a waitlisted user through to the course flow', () => {
    expect(
      shouldRehome({
        ...base,
        memberships: groupsOf(projectGroup(LINK_VLAB, LINK_PROJECT, 'WAITLISTED')),
      })
    ).toBe(false);
  });

  it('rehomes a non-member', () => {
    expect(shouldRehome(base)).toBe(true);
  });

  it('rehomes when the API answers no project (missing or hidden)', () => {
    expect(shouldRehome({ ...base, hasProject: false, projectError: null })).toBe(true);
  });

  it.each(['FORBIDDEN', 'NOT_FOUND'] as const)('rehomes when the read is refused: %s', (code) => {
    expect(
      shouldRehome({ ...base, hasProject: false, projectError: new WorkspaceApiError(code, 'x') })
    ).toBe(true);
  });

  it.each([
    ['an outage', new WorkspaceApiError('SERVICE_BUSY', 'x')],
    ['a network error', new TypeError('fetch failed')],
  ])('keeps the /sync fallback on %s', (_, projectError) => {
    expect(shouldRehome({ ...base, hasProject: false, projectError })).toBe(false);
  });

  it('keeps the /sync flow for a user with no groups', () => {
    expect(shouldRehome({ ...base, memberships: groupsOf() })).toBe(false);
  });
});
