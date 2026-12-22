import { getEntityCoreContext } from '@/api/entitycore/utils';
import {
  smallScaleSimulatorApi,
  smallScaleSimulatorHeaders,
} from '@/api/small-scale-simulator/utils';
import { config } from '@/config';

import {
  SPINY_MORPHOLOGY_PACK_VERSION,
  type TSpinyMorphologyPackParts,
} from './spiny-morphology-pack-format';

import type { MorphologyPackState } from '@/api/small-scale-simulator/circuit/morphology-pack';
import type { WorkspaceContext } from '@/types/common';

export const SpinyMorphologyPackNoPackReason = {
  NoSpines: 'no_spines',
  TooLarge: 'too_large',
  InvalidFile: 'invalid_file',
  UnsupportedFormat: 'unsupported_format',
} as const;

export type TSpinyMorphologyPackNoPackReason =
  (typeof SpinyMorphologyPackNoPackReason)[keyof typeof SpinyMorphologyPackNoPackReason];

/** Where Bluenaas has the morphology's spiny morphology pack, which it builds the first time it is asked. */
export type TSpinyMorphologyPackStatus =
  | {
      state: typeof MorphologyPackState.Ready;
      size: number;
      sha256: string;
      parts: TSpinyMorphologyPackParts;
    }
  | { state: typeof MorphologyPackState.Building; queue_position?: number | null }
  | { state: typeof MorphologyPackState.Refused; reason: TSpinyMorphologyPackNoPackReason }
  | { state: typeof MorphologyPackState.Failed };

const packPath = (morphologyId: string) =>
  `/cell-morphology/${encodeURIComponent(morphologyId)}/spiny-morphology-pack`;

/** The pack's status, its build queued where there is neither a pack nor a build. */
export async function requestSpinyMorphologyPack({
  ctx,
  morphologyId,
  signal,
}: {
  ctx: WorkspaceContext;
  morphologyId: string;
  signal?: AbortSignal;
}) {
  const api = await smallScaleSimulatorApi();

  return api.post<TSpinyMorphologyPackStatus>(packPath(morphologyId), {
    queryParams: { version: SPINY_MORPHOLOGY_PACK_VERSION },
    headers: {
      ...getEntityCoreContext(ctx).headers,
      accept: 'application/json',
    },
    signal,
  });
}

/** The URL and headers of the pack's bytes, for range reads of its own; the URL names the pack's digest. */
export async function buildSpinyMorphologyPackRequest({
  ctx,
  morphologyId,
  sha256,
}: {
  ctx: WorkspaceContext | null;
  morphologyId: string;
  sha256: string;
}): Promise<{ url: string; headers: Record<string, string> }> {
  const headers = await smallScaleSimulatorHeaders(ctx);
  const url = new URL(`${config.SMALL_SCALE_SIMULATOR_URL}${packPath(morphologyId)}`);
  url.searchParams.set('sha256', sha256);
  return { url: url.href, headers };
}
