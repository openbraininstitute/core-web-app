const SERVICES = ['admin', 'services'] as const;
const TENANCY = ['admin', 'tenancy'] as const;
const BILLING = ['admin', 'billing'] as const;
const PROMOTIONS = [...BILLING, 'promotions'] as const;
const ACCOUNTING = ['admin', 'accounting'] as const;

export const adminQueryKeys = {
  services: () => SERVICES,
  serviceHealth: (key: string) => [...SERVICES, 'health', key] as const,
  tenancy: () => TENANCY,
  labs: () => [...TENANCY, 'labs'] as const,
  lab: (vlabId: string) => [...TENANCY, 'lab', vlabId] as const,
  labMembers: (vlabId: string) => [...TENANCY, 'lab', vlabId, 'members'] as const,
  labInvites: (vlabId: string) => [...TENANCY, 'lab', vlabId, 'invites'] as const,
  projects: () => [...TENANCY, 'projects'] as const,
  project: (projectId: string) => [...TENANCY, 'project', projectId] as const,
  labProjectNames: (vlabId: string) => [...TENANCY, 'lab', vlabId, 'project-names'] as const,
  projectMembers: (projectId: string) => [...TENANCY, 'project', projectId, 'members'] as const,
  users: () => [...TENANCY, 'users'] as const,
  user: (userId: string) => [...TENANCY, 'user', userId] as const,
  subscriptions: () => [...TENANCY, 'subscriptions'] as const,
  labPlan: (vlabId: string) => [...TENANCY, 'subscriptions', 'lab', vlabId] as const,
  payments: () => [...TENANCY, 'payments'] as const,
  search: (query: string) => [...TENANCY, 'search', query] as const,
  idLookup: (labId: string | null, projectId: string | null) =>
    [...TENANCY, 'id-lookup', labId, projectId] as const,
  courses: (query: string) => [...TENANCY, 'courses', query] as const,
  course: (courseId: string) => [...TENANCY, 'course', courseId] as const,
  courseBatches: (courseId: string) => [...TENANCY, 'course', courseId, 'batches'] as const,
  institutions: (query: string) => [...TENANCY, 'institutions', query] as const,
  billing: () => BILLING,
  plans: () => [...BILLING, 'plans'] as const,
  creditRates: () => [...BILLING, 'credit-rates'] as const,
  promotions: () => PROMOTIONS,
  promotionList: () => [...PROMOTIONS, 'list'] as const,
  promotionAnalytics: () => [...PROMOTIONS, 'analytics'] as const,
  promotion: (promotionId: string) => [...PROMOTIONS, 'code', promotionId] as const,
  // Outside `promotions()`: no promotion write changes the redemptions.
  promotionUsage: (promotionId: string) => [...BILLING, 'promotion-usage', promotionId] as const,
  accounting: () => ACCOUNTING,
  accountingLabs: () => [...ACCOUNTING, 'labs'] as const,
  accountingAccount: (accountId: string) => [...ACCOUNTING, 'account', accountId] as const,
  accountingProjects: (vlabId: string) => [...ACCOUNTING, 'account', vlabId, 'projects'] as const,
  accountingAllProjects: (vlabId: string) =>
    [...ACCOUNTING, 'account', vlabId, 'all-projects'] as const,
  accountingReserveId: (projectId: string) => [...ACCOUNTING, 'reserve-id', projectId] as const,
  accountingOpenJobs: (accountId: string) => [...ACCOUNTING, 'jobs', 'open', accountId] as const,
  accountingLabJobs: (vlabId: string) => [...ACCOUNTING, 'jobs', 'lab', vlabId] as const,
  accountingRecentJobs: (projectId: string) =>
    [...ACCOUNTING, 'jobs', 'recent', projectId] as const,
  accountingLabJournal: (vlabId: string) => [...ACCOUNTING, 'journal', 'lab', vlabId] as const,
  accountingRecent: (accountId: string) => [...ACCOUNTING, 'journal', 'recent', accountId] as const,
  accountingProjectOptions: (vlabId: string) =>
    [...ACCOUNTING, 'account', vlabId, 'project-options'] as const,
  accountingJobs: () => [...ACCOUNTING, 'jobs'] as const,
  accountingJob: (jobId: string) => [...ACCOUNTING, 'job', jobId] as const,
  accountingJournal: () => [...ACCOUNTING, 'journal'] as const,
  accountingDiscounts: () => [...ACCOUNTING, 'discounts'] as const,
  accountingLabDiscounts: (vlabId: string) => [...ACCOUNTING, 'discounts', vlabId] as const,
  accountingPrices: () => [...ACCOUNTING, 'prices'] as const,
  accountingPrice: (priceId: number) => [...ACCOUNTING, 'price', priceId] as const,
  accountingPricesFor: (filters: Record<string, unknown>) =>
    [...ACCOUNTING, 'prices', filters] as const,
  accountingReport: (path: string) => [...ACCOUNTING, 'report', path] as const,
  accountingSystemBalance: () => [...ACCOUNTING, 'balance', 'system'] as const,
};
