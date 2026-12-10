import { compact } from 'es-toolkit/compat';

import type { Modifier } from '@apollo/client/cache';
import type {
  Role,
  TeamInviteFragment,
  TeamMemberFragment,
} from '@/api/workspace-manager/gql/graphql';

/** A row of a team list: a member, or an invite not accepted yet. */
export type TeamRow = TeamMemberFragment | TeamInviteFragment;

export const isMember = (row: TeamRow): row is TeamMemberFragment => row.__typename === 'Member';

export const rowKey = (row: TeamRow) => (isMember(row) ? row.userId : row.uuid);

/** First and last name, else username, else email; an invite shows its email. */
export function rowName(row: TeamRow): string {
  if (!isMember(row)) return row.email;
  return compact([row.firstName, row.lastName]).join(' ') || row.username || (row.email ?? '');
}

type CachedPage = { items: ReadonlyArray<{ userId?: string } | undefined>; end?: number };

/**
 * A `cache.modify` updater for a parent's `members` page (`Member` is not normalized, so its
 * rows live inside the page). `cache.ts` `offsetPage` keeps the list's length in `end`; a
 * removed row must lower it too, or the next read misses and asks the server again.
 */
export function editMembers(
  userId: string,
  edit: { remove: true } | { role: Role }
): Modifier<unknown> {
  return (value) => {
    const page = value as CachedPage;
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
