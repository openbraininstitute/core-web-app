import { describe, expect, it } from 'vitest';

import {
  getLinkedEntityId,
  pickFallbackWorkspace,
  readSharedLink,
  resolveSharedLinkDestination,
} from '@/features/shared-links/helpers';

import type { UserGroup, VlmUserGroupsResponse } from '@/api/virtual-lab-svc/queries/types';

const ROOT = '/app/virtual-lab';
const LINK_VLAB = 'vlab-link';
const LINK_PROJECT = 'proj-link';
const MY_VLAB = 'vlab-mine';
const MY_PROJECT = 'proj-mine';
const RECENT_VLAB = 'vlab-recent';
const RECENT_PROJECT = 'proj-recent';
const ENTITY_ID = 'entity-1';

const projectGroup = (virtualLabId: string, projectId: string, name = 'member'): UserGroup => ({
  group_id: `${projectId}-${name}`,
  name: `proj/${virtualLabId}/${projectId}/${name}`,
  group_type: 'project',
  virtual_lab_id: virtualLabId,
  project_id: projectId,
  role: 'member',
});

const groupsOf = (...groups: UserGroup[]) => ({ data: { groups } }) as VlmUserGroupsResponse;

const MINE = groupsOf(projectGroup(MY_VLAB, MY_PROJECT));
const MINE_AND_RECENT = groupsOf(
  projectGroup(MY_VLAB, MY_PROJECT),
  projectGroup(RECENT_VLAB, RECENT_PROJECT)
);
const RECENT = { virtual_lab_id: RECENT_VLAB, project_id: RECENT_PROJECT };
const LINK = { virtualLabId: LINK_VLAB, projectId: LINK_PROJECT };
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
        groups: MINE_AND_RECENT,
        recent: RECENT,
        entity: { readable: true, isPublic: true, projectId: LINK_PROJECT },
      })
    ).toBe(`${ROOT}/${RECENT_VLAB}/${RECENT_PROJECT}/logbook/log-1/page/page-2`);
  });

  it('opens a private log in the project of the user that owns it', () => {
    expect(
      destination({
        link: linkOf('/logbook/log-1/page/page-2'),
        groups: MINE_AND_RECENT,
        recent: RECENT,
        entity: { readable: true, isPublic: false, projectId: MY_PROJECT },
      })
    ).toBe(`${ROOT}/${MY_VLAB}/${MY_PROJECT}/logbook/log-1/page/page-2`);
  });

  it('shows the private-item 403 for a private log outside the user projects', () => {
    expect(
      destination({
        link: linkOf('/logbook/log-1'),
        groups: MINE,
        recent: null,
        entity: { readable: true, isPublic: false, projectId: LINK_PROJECT },
      })
    ).toBe(`${ROOT}/forbidden?reason=private-entity`);
  });
});

describe('pickFallbackWorkspace', () => {
  it('prefers the recent workspace when the user can still enter it', () => {
    expect(
      pickFallbackWorkspace({ groups: MINE_AND_RECENT, recent: RECENT, exclude: LINK })
    ).toEqual({
      virtualLabId: RECENT_VLAB,
      projectId: RECENT_PROJECT,
    });
  });

  it('skips a recent workspace the user left', () => {
    expect(pickFallbackWorkspace({ groups: MINE, recent: RECENT, exclude: LINK })).toEqual({
      virtualLabId: MY_VLAB,
      projectId: MY_PROJECT,
    });
  });

  it('skips the workspace the link failed to open', () => {
    const groups = groupsOf(
      { ...projectGroup(MY_VLAB, MY_PROJECT), group_type: 'vlab', project_id: undefined },
      projectGroup(MY_VLAB, MY_PROJECT)
    );
    const broken = { virtualLabId: MY_VLAB, projectId: 'no-such-project' };
    expect(
      pickFallbackWorkspace({
        groups,
        recent: { virtual_lab_id: MY_VLAB, project_id: 'no-such-project' },
        exclude: broken,
      })
    ).toEqual({ virtualLabId: MY_VLAB, projectId: MY_PROJECT });
  });

  it('skips a waitlisted project', () => {
    const groups = groupsOf(projectGroup(MY_VLAB, MY_PROJECT, 'waitlisted'));
    expect(pickFallbackWorkspace({ groups, recent: null, exclude: LINK })).toBeNull();
  });
});

describe('resolveSharedLinkDestination', () => {
  it('names the workspace a redirect leads into, and none for the 403', () => {
    const args = { link: linkOf('/data'), groups: MINE, recent: null, exclude: LINK };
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
        groups: MINE_AND_RECENT,
        recent: RECENT,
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
        groups: MINE_AND_RECENT,
        recent: RECENT,
        entity: { readable: true, isPublic: false, projectId: MY_PROJECT },
      })
    ).toBe(`${ROOT}/${MY_VLAB}/${MY_PROJECT}/data/view/circuit/${ENTITY_ID}/overview`);
  });

  it('shows the private-item 403 when the user is not in the entity project', () => {
    expect(
      destination({
        link: linkOf(`/data/view/circuit/${ENTITY_ID}/overview`),
        groups: MINE,
        recent: null,
        entity: { readable: true, isPublic: false, projectId: LINK_PROJECT },
      })
    ).toBe(`${ROOT}/forbidden?reason=private-entity`);
  });

  it('shows the private-item 403 when entitycore refuses the entity', () => {
    expect(
      destination({
        link: linkOf(`/data/view/circuit/${ENTITY_ID}/overview`),
        groups: MINE,
        recent: null,
        entity: { readable: false },
      })
    ).toBe(`${ROOT}/forbidden?reason=private-entity`);
  });

  it('maps a non-entity page with the workspace-switch rules', () => {
    expect(
      destination({
        link: linkOf('/data/browse/entity/circuit', '?scope=public&foo=1'),
        groups: MINE,
        recent: null,
        entity: null,
      })
    ).toBe(`${ROOT}/${MY_VLAB}/${MY_PROJECT}/data/browse/entity/circuit?scope=public`);
  });

  it('sends a user with no workspace to setup, keeping the link', () => {
    const link = linkOf(`/data/view/circuit/${ENTITY_ID}/overview`);
    expect(
      destination({
        link,
        groups: groupsOf(),
        recent: null,
        entity: { readable: true, isPublic: true, projectId: LINK_PROJECT },
      })
    ).toBe(`${ROOT}/sync?redirectUrl=${encodeURIComponent(link.pathname)}`);
  });

  it('shows the workspace 403 when the user has groups but no project to enter', () => {
    expect(
      destination({
        link: linkOf('/data'),
        groups: groupsOf(projectGroup(MY_VLAB, MY_PROJECT, 'waitlisted')),
        recent: null,
        entity: null,
      })
    ).toBe(`${ROOT}/forbidden?reason=workspace`);
  });
});
