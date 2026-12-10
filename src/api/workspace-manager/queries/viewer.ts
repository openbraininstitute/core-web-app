import {
  projectHeaders,
  readServerSentEvents,
  workspaceManagerApi,
} from '@/api/workspace-manager/utils';

import type {
  TBootstrapRunStatus,
  TBootstrapWorkspaceBody,
  TCountry,
  TOnboardingStatus,
  TPreferences,
  TProfile,
  TRecentWorkspace,
  TResumeWorkspaceBootstrapBody,
  TRole,
  TSetOnboardingStatusBody,
  TSortDirection,
  TUpdatePreferencesBody,
  TUpdateProfileBody,
  TUpdateProfilePayload,
  TUserMemberships,
  TVirtualLabOrder,
  TVirtualLabPage,
  TVirtualLabWithCourse,
  TWorkspaceBootstrap,
} from '@/api/workspace-manager/types/schema';
import type { WorkspaceContext } from '@/types/common';

/** List the countries for the sign-up and billing forms, by name. */
export async function getCountries() {
  const api = await workspaceManagerApi();
  return api.get<TCountry[]>('/country');
}

/** Get the lab the caller owns. 404 when they own none. */
export async function getMe() {
  const api = await workspaceManagerApi();
  return api.get<TVirtualLabWithCourse>('/me');
}

/** List the caller's labs and projects with their roles, from Keycloak. */
export async function getMyMemberships() {
  const api = await workspaceManagerApi();
  return api.get<TUserMemberships>('/me/membership');
}

/** Get the caller's onboarding status, one entry per feature. */
export async function getOnboarding() {
  const api = await workspaceManagerApi();
  return api.get<TOnboardingStatus[]>('/me/onboarding');
}

/** Change one feature's onboarding status. The answer lists every feature. */
export async function setOnboardingStatus({
  feature,
  body,
}: {
  feature: string;
  body?: TSetOnboardingStatusBody;
}) {
  const api = await workspaceManagerApi();
  return api.put<TOnboardingStatus[]>(`/me/onboarding/${feature}`, {
    headers: { 'content-type': 'application/json' },
    body,
  });
}

/** Get the caller's settings. */
export async function getPreferences() {
  const api = await workspaceManagerApi();
  return api.get<TPreferences>('/me/preference');
}

/** Set the caller's workspace hierarchy and species preference. */
export async function updatePreferences({ body }: { body: TUpdatePreferencesBody }) {
  const api = await workspaceManagerApi();
  return api.patch<TPreferences>('/me/preference', {
    headers: { 'content-type': 'application/json' },
    body,
  });
}

/** Get the caller's Keycloak profile. */
export async function getProfile() {
  const api = await workspaceManagerApi();
  return api.get<TProfile>('/me/profile');
}

/** Set the caller's whole profile in Keycloak and on their Stripe customer. */
export async function updateProfile({ body }: { body: TUpdateProfileBody }) {
  const api = await workspaceManagerApi();
  return api.patch<TUpdateProfilePayload>('/me/profile', {
    headers: { 'content-type': 'application/json' },
    body,
  });
}

/** Tell whether no other user has ?email=. */
export async function checkProfileEmail({ email }: { email: string }) {
  const api = await workspaceManagerApi();
  return api.get<boolean>('/me/profile:checkEmail', { queryParams: { email } });
}

/** Get the lab and project the caller opened last, or the default. 404 when none. */
export async function getRecentWorkspace() {
  const api = await workspaceManagerApi();
  return api.get<TRecentWorkspace>('/me/recent-workspace');
}

/** Remember the lab and project the caller opened. */
export async function setRecentWorkspace({ context }: { context: WorkspaceContext }) {
  const api = await workspaceManagerApi();
  return api.put<TRecentWorkspace>('/me/recent-workspace', {
    headers: { ...projectHeaders(context) },
  });
}

/** List the labs the caller belongs to, newest first. */
export async function getMyVirtualLabs({
  offset,
  limit,
  query,
  role,
  owned,
  orderBy,
  direction,
}: {
  offset?: number;
  limit?: number;
  query?: string | null;
  role?: TRole | null;
  owned?: boolean | null;
  orderBy?: TVirtualLabOrder;
  direction?: TSortDirection;
}) {
  const api = await workspaceManagerApi();
  return api.get<TVirtualLabPage>('/me/virtual-lab', {
    queryParams: { offset, limit, query, role, owned, orderBy, direction },
  });
}

/** Give a WAITING bootstrap run the name the user chose. It continues at once. */
export async function resumeWorkspaceBootstrap({
  runId,
  body,
}: {
  runId: string;
  body?: TResumeWorkspaceBootstrapBody;
}) {
  const api = await workspaceManagerApi();
  return api.post<TWorkspaceBootstrap>(`/me/workspace-bootstrap/${runId}:resume`, {
    headers: { 'content-type': 'application/json' },
    body,
  });
}

/** Set up the caller's profile, first lab and first project in one run, or return their live run. Watch it on GET /v2/me/workspace-bootstrap/{runId}/event. */
export async function bootstrapWorkspace({ body }: { body?: TBootstrapWorkspaceBody }) {
  const api = await workspaceManagerApi();
  return api.post<TWorkspaceBootstrap>('/me/workspace:bootstrap', {
    headers: { 'content-type': 'application/json' },
    body,
  });
}

/** One `event: step` of the bootstrap stream. The stream is not in the OpenAPI schema. */
export type TBootstrapStreamStep = {
  step: 'identity' | 'virtual-lab' | 'project';
  status: 'in_progress' | 'completed' | 'passed' | 'error' | 'retryable';
  progress: number;
  message: string;
  errorCode: string | null;
  data: {
    virtualLabUuid: string | null;
    virtualLabName: string | null;
    projectUuid: string | null;
    projectName: string | null;
  };
};

export type TBootstrapStreamEvent =
  | { event: 'step'; data: TBootstrapStreamStep }
  | { event: 'done'; data: { status: TBootstrapRunStatus } };

/** Stream the steps of a bootstrap run: a snapshot, then each change, then `done` when it finishes. */
export async function* watchWorkspaceBootstrap({
  runId,
  signal,
}: {
  runId: string;
  signal?: AbortSignal;
}): AsyncGenerator<TBootstrapStreamEvent> {
  const api = await workspaceManagerApi();
  const response = await api.get<Response>(
    `/me/workspace-bootstrap/${runId}/event`,
    { signal },
    { asRawResponse: true }
  );
  if (!response.body) return;
  for await (const event of readServerSentEvents(response.body)) {
    yield event as TBootstrapStreamEvent;
  }
}
