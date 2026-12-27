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
