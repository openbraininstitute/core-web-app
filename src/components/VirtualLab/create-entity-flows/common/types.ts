import type { TRole } from '@/api/virtual-lab-svc/queries/types';

export const MemberRoleMap = {
  member: 'member',
  admin: 'administrator',
};

export const InviteStatus = {
  Pending: 'pending',
  Accept: 'accept',
} as const;
export type TInviteStatus = (typeof InviteStatus)[keyof typeof InviteStatus];

export type TMember = {
  index: number;
  id: string;
  role: TRole;
  initials: string;
  name: string;
  email: string;
  status?: TInviteStatus | null;
};

export const SIZE_MAP = {
  small: 'h-16 w-16',
  medium: 'h-20 w-20',
  large: 'h-24 w-24',
};
