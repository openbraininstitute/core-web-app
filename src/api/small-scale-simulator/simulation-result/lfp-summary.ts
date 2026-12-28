import { getEntityCoreContext } from '@/api/entitycore/utils';
import { smallScaleSimulatorApi } from '@/api/small-scale-simulator/utils';
import { getSession } from '@/auth-fetch';
import { config } from '@/config';

import type { WorkspaceContext } from '@/types/common';

export const NoSummaryReason = {
  NotLfpReport: 'not_lfp_report',
  TooLarge: 'too_large',
  Unreadable: 'unreadable',
} as const;
export type TNoSummaryReason = (typeof NoSummaryReason)[keyof typeof NoSummaryReason];

export const LfpSummaryState = {
  Ready: 'ready',
  Building: 'building',
  Refused: 'refused',
  Failed: 'failed',
} as const;

/** Where Bluenaas has an LFP report's summary, which it builds the first time it is asked. */
export type TLfpSummaryStatus =
  | { state: typeof LfpSummaryState.Ready; size: number; sha256: string }
  | { state: typeof LfpSummaryState.Building; queue_position?: number | null }
  | { state: typeof LfpSummaryState.Refused; reason: TNoSummaryReason }
  | { state: typeof LfpSummaryState.Failed };

export type TLfpSummarySource = { ctx: WorkspaceContext; resultId: string; assetId: string };

const summaryPath = (resultId: string, assetId: string, part = '') =>
  `/simulation-result/${resultId}/lfp-summary${part}?asset=${encodeURIComponent(assetId)}`;

function contextHeaders(ctx: WorkspaceContext) {
  return { ...getEntityCoreContext(ctx).headers, accept: 'application/json' };
}

const ifMatch = (sha256: string) => ({ 'If-Match': `"${sha256}"` });

/** The summary's status, its build queued where there is neither a summary nor a build. */
export async function requestLfpSummary({ ctx, resultId, assetId }: TLfpSummarySource) {
  const api = await smallScaleSimulatorApi();
  return api.post<TLfpSummaryStatus>(summaryPath(resultId, assetId), {
    headers: contextHeaders(ctx),
  });
}

/** The summary's index: where each of its datasets lies in its file. */
export async function getLfpSummaryIndex(
  { ctx, resultId, assetId }: TLfpSummarySource,
  sha256: string
) {
  const api = await smallScaleSimulatorApi();
  return api.get<unknown>(summaryPath(resultId, assetId, '/index'), {
    headers: { ...contextHeaders(ctx), ...ifMatch(sha256) },
  });
}

/** The URL and headers of the summary's bytes, for range reads of its own. */
export async function buildLfpSummaryRequest(
  { ctx, resultId, assetId }: TLfpSummarySource,
  sha256: string
) {
  const session = await getSession();
  const headers: Record<string, string> = {
    ...getEntityCoreContext(ctx).headers,
    ...ifMatch(sha256),
  };
  if (session?.accessToken) headers.Authorization = `Bearer ${session.accessToken}`;
  return { url: `${config.SMALL_SCALE_SIMULATOR_URL}${summaryPath(resultId, assetId)}`, headers };
}
