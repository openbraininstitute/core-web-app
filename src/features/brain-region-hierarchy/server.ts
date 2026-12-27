import 'server-only';

import { getWorkspaceHierarchySpeciesPreference } from '@/api/virtual-lab-svc/queries/user';
import { loadBrainRegionUrlState } from '@/features/brain-region-hierarchy/constants';
import { resolveFirstSelection } from '@/features/brain-region-hierarchy/helpers';
import { getQueryClient } from '@/query-provider/server';
import { keyBuilderHierarchy } from '@/ui/use-query-keys/atlas';

import type { SearchParams } from 'nuqs/server';

/** The preference saved for the user. Everyone in a request who asks for it shares one call. */
export const savedSelectionQuery = () => ({
  queryKey: keyBuilderHierarchy.hierarchyPreference(),
  queryFn: () => getWorkspaceHierarchySpeciesPreference(),
});

/** `resolveFirstSelection` on the server; it asks for the preference only when the URL is silent. */
export async function getFirstSelection(searchParams: Promise<SearchParams>) {
  const urlState = await loadBrainRegionUrlState(searchParams);
  const fromUrl = resolveFirstSelection({ ...urlState, preference: undefined });
  if (fromUrl) return fromUrl;

  const queryClient = await getQueryClient();
  const saved = await queryClient.fetchQuery(savedSelectionQuery());
  return resolveFirstSelection({ ...urlState, preference: saved?.data?.preference ?? null });
}
