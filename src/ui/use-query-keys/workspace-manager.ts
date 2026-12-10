import type { WorkspaceContext } from '@/types/common';

export const prefix = 'workspace-manager';

type TPage = { offset?: number; limit?: number };

/** Keys nest: invalidating `lab(id)` covers every read of that lab, `project(ctx)` of that project. */
export const workspaceManagerKeys = {
  me: () => [prefix, 'me'] as const,
  profile: () => [prefix, 'me', 'profile'] as const,
  memberships: () => [prefix, 'me', 'memberships'] as const,
  myVirtualLabs: (params: object = {}) => [prefix, 'me', 'virtual-labs', params] as const,
  onboarding: () => [prefix, 'me', 'onboarding'] as const,
  preferences: () => [prefix, 'me', 'preferences'] as const,
  recentWorkspace: () => [prefix, 'me', 'recent-workspace'] as const,
  ownedVirtualLab: () => [prefix, 'me', 'owned-virtual-lab'] as const,
  mySubscription: () => [prefix, 'me', 'subscription'] as const,
  myPayments: (params: object = {}) => [prefix, 'me', 'payments', params] as const,

  countries: () => [prefix, 'countries'] as const,
  creditConversion: (params: object) => [prefix, 'credit-conversion', params] as const,
  billingQuote: (params: object) => [prefix, 'billing-quote', params] as const,
  setupIntent: (idempotencyKey: string) => [prefix, 'setup-intent', idempotencyKey] as const,

  lab: (virtualLabId: string) => [prefix, 'lab', virtualLabId] as const,
  labDetail: (virtualLabId: string) => [prefix, 'lab', virtualLabId, 'detail'] as const,
  labMembers: (virtualLabId: string, page: TPage = {}) =>
    [prefix, 'lab', virtualLabId, 'members', page] as const,
  labInvites: (virtualLabId: string, params: object = {}) =>
    [prefix, 'lab', virtualLabId, 'invites', params] as const,
  labProjects: (virtualLabId: string, params: object = {}) =>
    [prefix, 'lab', virtualLabId, 'projects', params] as const,
  labBalance: (virtualLabId: string) => [prefix, 'lab', virtualLabId, 'balance'] as const,
  labEmailVerification: (virtualLabId: string, params: object = {}) =>
    [prefix, 'lab', virtualLabId, 'email-verification', params] as const,
  labNameAvailable: (name: string) => [prefix, 'lab-name', name] as const,

  project: ({ virtualLabId, projectId }: WorkspaceContext) =>
    [prefix, 'lab', virtualLabId, 'project', projectId] as const,
  projectDetail: (context: WorkspaceContext) =>
    [...workspaceManagerKeys.project(context), 'detail'] as const,
  projectMembers: (context: WorkspaceContext, page: TPage = {}) =>
    [...workspaceManagerKeys.project(context), 'members', page] as const,
  projectInvites: (context: WorkspaceContext, params: object = {}) =>
    [...workspaceManagerKeys.project(context), 'invites', params] as const,
  projectBalance: (context: WorkspaceContext) =>
    [...workspaceManagerKeys.project(context), 'balance'] as const,
  projectUsageReports: (context: WorkspaceContext, params: object = {}) =>
    [...workspaceManagerKeys.project(context), 'usage-reports', params] as const,

  course: (courseId: string) => [prefix, 'course', courseId] as const,
  courseSeats: (courseId: string, params: object = {}) =>
    [prefix, 'course', courseId, 'seats', params] as const,
  courseEnrolments: (courseId: string, params: object = {}) =>
    [prefix, 'course', courseId, 'enrolments', params] as const,
};
