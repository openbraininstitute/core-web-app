import { authApiClient } from '@/api/api-client';
import { getEntityCoreContext } from '@/api/entitycore/utils';
import { getSession } from '@/auth-fetch';
import { config } from '@/config';

import type { WorkspaceContext } from '@/types/common';

export async function smallScaleSimulatorApi(url?: string) {
  const api = await authApiClient(url ?? config.SMALL_SCALE_SIMULATOR_URL);
  return api;
}

/** Headers for a fetch of Bluenaas's own: the entitycore context and the session's token. */
export async function smallScaleSimulatorHeaders(
  ctx: WorkspaceContext | null
): Promise<Record<string, string>> {
  const session = await getSession();
  const headers: Record<string, string> = { ...getEntityCoreContext(ctx).headers };
  if (session?.accessToken) headers.Authorization = `Bearer ${session.accessToken}`;
  return headers;
}
