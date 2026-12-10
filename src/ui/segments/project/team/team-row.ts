import { compact } from 'es-toolkit/compat';

import type {
  TRole,
  TTeamInviteFragment,
  TTeamMemberFragment,
} from '@/api/workspace-manager/gql/graphql';
import type { TCacheModifier } from '@/api/workspace-manager/types';

export type TTeamRow = TTeamMemberFragment | TTeamInviteFragment;

export const isMember = (row: TTeamRow): row is TTeamMemberFragment => row.__typename === 'Member';

export const rowKey = (row: TTeamRow) => (isMember(row) ? row.userId : row.uuid);

export function rowName(row: TTeamRow): string {
  if (!isMember(row)) return row.email;
  return compact([row.firstName, row.lastName]).join(' ') || row.username || (row.email ?? '');
}

type TCachedPage = { items: ReadonlyArray<{ userId?: string } | undefined>; end?: number };

export function editMembers(
  userId: string,
  edit: { remove: true } | { role: TRole }
): TCacheModifier<unknown> {
  return (value) => {
    const page = value as TCachedPage;
    if ('remove' in edit) {
      const items = page.items.filter((m) => m?.userId !== userId);
      const removed = page.items.length - items.length;
      return { ...page, items, end: page.end === undefined ? undefined : page.end - removed };
    }
    return {
      ...page,
      items: page.items.map((m) => (m?.userId === userId ? { ...m, role: edit.role } : m)),
    };
  };
}
