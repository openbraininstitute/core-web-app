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

type VirtualLabFlowSteps = 'information' | 'plans' | 'members' | 'payment' | 'contact-us';
export type ProjectFlowSteps = 'virtual-lab' | 'information' | 'members';

export type Step = { id: VirtualLabFlowSteps | ProjectFlowSteps; label: string };

export const projectFlowSteps: Array<{ id: ProjectFlowSteps; label: string }> = [
  { id: 'virtual-lab', label: 'Virtual lab' },
  { id: 'information', label: 'Information' },
  { id: 'members', label: 'Members' },
];
export type ProjectFlowStepsArray = typeof projectFlowSteps;
