import 'server-only';

import { ResolveWorkspaceDocument } from '@/api/workspace-manager/gql/graphql';
import { query } from '@/api/workspace-manager/server';

import type { TResolvedWorkspace } from '@/ui/segments/app-setup/helpers';

/**
 * The caller's profile, own lab, its newest project and the last opened workspace, in one read.
 * Kept apart from `helpers.tsx` because the client screens import that file.
 */
export async function resolveWorkspace(): Promise<
  TResolvedWorkspace & {
    recentWorkspace: { virtualLabUuid: string; projectUuid: string } | null;
  }
> {
  // A field that fails comes back null (as each call did before), not as a failed page.
  const { data } = await query({ query: ResolveWorkspaceDocument, errorPolicy: 'all' });
  const viewer = data?.viewer;
  const lab = viewer?.ownedVirtualLab;
  const project = lab?.projects.items[0];
  return {
    profile: viewer?.profile ?? null,
    virtualLab: lab ? { uuid: lab.uuid, name: lab.name } : null,
    project: project ? { uuid: project.uuid, name: project.name } : null,
    recentWorkspace: viewer?.recentWorkspace ?? null,
  };
}
