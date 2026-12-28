/**
 * @file On the server: which species and brain region does this page start with?
 *
 * It looks at the address of the page first. If the address says nothing, it asks for the choice
 * you saved last time. So a link with a species in it saves one request.
 *
 * `use-first-selection.ts` does the same in the browser.
 *
 * @example
 * const first = await getFirstSelection(searchParams);
 * // { mode: 'all', brainRegionId: null } when nothing was chosen
 */

import 'server-only';

import { loadBrainRegionUrlState } from '@/features/brain-region-hierarchy/constants';
import { resolveFirstSelection } from '@/features/brain-region-hierarchy/helpers';
import { savedSelectionQuery } from '@/features/brain-region-hierarchy/queries';
import { getQueryClient } from '@/query-provider/server';

import type { SearchParams } from 'nuqs/server';

/** `resolveFirstSelection` on the server; it asks for the preference only when the URL is silent. */
export async function getFirstSelection(searchParams: Promise<SearchParams>) {
  const urlState = await loadBrainRegionUrlState(searchParams);
  const fromUrl = resolveFirstSelection({ ...urlState, preference: undefined });
  if (fromUrl) return fromUrl;

  const queryClient = await getQueryClient();
  const saved = await queryClient.fetchQuery(savedSelectionQuery());
  return resolveFirstSelection({ ...urlState, preference: saved?.data?.preference ?? null });
}
