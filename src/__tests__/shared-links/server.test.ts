import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError } from '@/api/error';
import { SharedLinkProjectDocument } from '@/api/workspace-manager/gql/graphql';
import { resolveSharedLinkRedirect } from '@/features/shared-links/server';

import type { ViewerMembershipsFragment } from '@/api/workspace-manager/gql/graphql';

const mocks = vi.hoisted(() => ({
  requestUrl: '',
  getProject: vi.fn(),
  recentWorkspace: null as { virtualLabUuid: string; projectUuid: string } | null,
  getEntity: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({
  headers: async () => new Headers({ 'x-obi-request-url': mocks.requestUrl }),
}));
// `query` answers the project check through `getProject`, and the recent workspace.
vi.mock('@/api/workspace-manager/server', () => ({
  query: async ({ query, variables }: { query: unknown; variables?: { projectUuid: string } }) =>
    query === SharedLinkProjectDocument
      ? { data: { project: await mocks.getProject(variables?.projectUuid) } }
      : { data: { viewer: { recentWorkspace: mocks.recentWorkspace } } },
}));
vi.mock('@/api/entitycore/queries/general/entity', () => ({ getEntity: mocks.getEntity }));

const ROOT = '/app/virtual-lab';
const memberOf = (virtualLabId: string, projectId: string) => ({
  __typename: 'UserProjectMembership' as const,
  projectUuid: projectId,
  virtualLabUuid: virtualLabId,
  role: 'MEMBER' as const,
});
const memberships: ViewerMembershipsFragment = {
  __typename: 'UserMemberships',
  groups: ['proj/vlab-mine/proj-old/member', 'proj/vlab-mine/proj-mine/member'],
  virtualLabs: [],
  projects: [memberOf('vlab-mine', 'proj-old'), memberOf('vlab-mine', 'proj-mine')],
};
const workspace = { virtualLabId: 'vlab-link', projectId: 'proj-link' };
/** The API answers null for a project that is gone. */
const existing = (...projectIds: string[]) =>
  mocks.getProject.mockImplementation(async (projectId: string) =>
    projectIds.includes(projectId) ? { uuid: projectId, virtualLabUuid: 'vlab-mine' } : null
  );

describe('resolveSharedLinkRedirect', () => {
  beforeEach(() => {
    mocks.requestUrl = `${ROOT}/vlab-link/proj-link/ai-assistants/claude`;
    mocks.recentWorkspace = { virtualLabUuid: 'vlab-mine', projectUuid: 'proj-old' };
    mocks.getProject.mockReset();
    mocks.getEntity.mockReset();
  });

  it('redirects into the recent workspace when it exists, checking it once', async () => {
    existing('proj-old', 'proj-mine');
    await expect(resolveSharedLinkRedirect({ workspace, memberships })).resolves.toBe(
      `${ROOT}/vlab-mine/proj-old/ai-assistants/claude`
    );
    expect(mocks.getProject).toHaveBeenCalledTimes(1);
    expect(mocks.getEntity).not.toHaveBeenCalled();
  });

  it('skips a deleted recent project for the next project the user can open', async () => {
    existing('proj-mine');
    await expect(resolveSharedLinkRedirect({ workspace, memberships })).resolves.toBe(
      `${ROOT}/vlab-mine/proj-mine/ai-assistants/claude`
    );
  });

  it('shows the 403 when no fallback project exists', async () => {
    existing();
    await expect(resolveSharedLinkRedirect({ workspace, memberships })).resolves.toBe(
      `${ROOT}/forbidden?reason=workspace`
    );
  });

  it('keeps the page of a public entity', async () => {
    mocks.requestUrl = `${ROOT}/vlab-link/proj-link/data/view/circuit/e-1/overview`;
    existing('proj-old');
    mocks.getEntity.mockResolvedValue({ authorized_public: true, authorized_project_id: 'x' });
    await expect(resolveSharedLinkRedirect({ workspace, memberships })).resolves.toBe(
      `${ROOT}/vlab-mine/proj-old/data/view/circuit/e-1/overview`
    );
  });

  it('says private only when entitycore answers 403/404', async () => {
    mocks.requestUrl = `${ROOT}/vlab-link/proj-link/data/view/circuit/e-1/overview`;
    mocks.getEntity.mockRejectedValue(new ApiError('forbidden', { status: 403 }));
    await expect(resolveSharedLinkRedirect({ workspace, memberships })).resolves.toBe(
      `${ROOT}/forbidden?reason=private-entity`
    );
    expect(mocks.getProject).not.toHaveBeenCalled();
  });

  it('falls back to the page rules when entitycore fails for another reason', async () => {
    mocks.requestUrl = `${ROOT}/vlab-link/proj-link/data/view/circuit/e-1/overview`;
    existing('proj-old');
    mocks.getEntity.mockRejectedValue(new ApiError('bad gateway', { status: 502 }));
    await expect(resolveSharedLinkRedirect({ workspace, memberships })).resolves.toBe(
      `${ROOT}/vlab-mine/proj-old/data/browse/entity/circuit`
    );
  });

  it('shows the private 403 when the entity project no longer exists', async () => {
    mocks.requestUrl = `${ROOT}/vlab-link/proj-link/data/view/circuit/e-1/overview`;
    existing();
    mocks.getEntity.mockResolvedValue({
      authorized_public: false,
      authorized_project_id: 'proj-mine',
    });
    await expect(resolveSharedLinkRedirect({ workspace, memberships })).resolves.toBe(
      `${ROOT}/forbidden?reason=private-entity`
    );
  });
});
