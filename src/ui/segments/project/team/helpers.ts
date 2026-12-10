import { compact } from 'es-toolkit/compat';

import type { TInvite, TMember } from '@/api/workspace-manager/types/schema';

export type TTeamRow = TMember | TInvite;

export const isMember = (row: TTeamRow): row is TMember => 'userId' in row;

export const rowKey = (row: TTeamRow) => (isMember(row) ? row.userId : row.uuid);

export function rowName(row: TTeamRow): string {
  if (!isMember(row)) return row.email;
  return compact([row.firstName, row.lastName]).join(' ') || row.username || (row.email ?? '');
}
