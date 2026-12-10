'use client';

import { useQuery as useApolloQuery, useMutation } from '@apollo/client/react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import { getBrainAtlases } from '@/api/entitycore/queries/general/brain-atlas';
import { getBrainRegionHierarchiesWithSpecies } from '@/api/entitycore/queries/general/brain-region';
import {
  UpdateHierarchyPreferenceDocument,
  ViewerHierarchyPreferenceDocument,
} from '@/api/workspace-manager/gql/graphql';
import { config } from '@/config';
import { transformSpecies } from '@/features/brain-region-hierarchy/helpers';
import {
  SPECIES_TAXONOMY_IDS,
  SpeciesSelectionMode,
} from '@/features/brain-region-hierarchy/types';
import { keyBuilderAtlas, keyBuilderHierarchy } from '@/ui/use-query-keys/atlas';
import { log } from '@/utils/logger';

import type { ApolloCache } from '@apollo/client';
import type { IBrainAtlas } from '@/api/entitycore/types/entities/brain-atlas';
import type { IBrainRegionHierarchiesResponse } from '@/api/entitycore/types/entities/brain-region-hierarchy';
import type {
  UpdateHierarchyPreferenceMutation,
  ViewerHierarchyPreferenceQuery,
} from '@/api/workspace-manager/gql/graphql';
import type {
  IHierarchyWithSpecies,
  IWorkspaceHierarchySpeciesPreference,
} from '@/features/brain-region-hierarchy/types';

const {
  HUMAN_DEFAULT__SELECTED_BRAIN_REGION_ID,
  MOUSE_DEFAULT__SELECTED_BRAIN_REGION_ID,
  RAT_DEFAULT__SELECTED_BRAIN_REGION_ID,
} = config;

/**
 * transform api response to HierarchyWithSpecies array with display names
 */
function transformHierarchiesResponse(response: IBrainRegionHierarchiesResponse) {
  if (!response?.data) return [];

  const result = response.data
    .filter((hierarchy) => !config.EXCLUDED_HIERARCHY_IDS.includes(hierarchy.id))
    .map((hierarchy) => ({
      id: hierarchy.id,
      name: hierarchy.name,
      species: transformSpecies(hierarchy.id, hierarchy.species),
    }));

  return result;
}

function mapAtlasByHierarchy(atlases: IBrainAtlas[] | undefined) {
  const atlasByHierarchyId = new Map<string, string>();
  for (const atlas of atlases ?? []) {
    atlasByHierarchyId.set(atlas.hierarchy_id, atlas.id);
  }
  return atlasByHierarchyId;
}

function getFallbackDefaultBrainRegionId(taxonomyId: string) {
  if (taxonomyId === SPECIES_TAXONOMY_IDS.HOMO_SAPIENS) {
    return HUMAN_DEFAULT__SELECTED_BRAIN_REGION_ID;
  }
  if (taxonomyId === SPECIES_TAXONOMY_IDS.RATTUS_NORVEGICUS) {
    return RAT_DEFAULT__SELECTED_BRAIN_REGION_ID;
  }
  return MOUSE_DEFAULT__SELECTED_BRAIN_REGION_ID;
}

/**
 * fetching available species and their brain region hierarchies
 *
 * automatic caching infinitely, 30 min garbage collection)
 *
 * @return list of all available species/hierarchy combinations
 */
export function useAvailableHierarchySpeciesQuery() {
  const query = useQuery({
    queryKey: keyBuilderHierarchy.hierarchies(),
    queryFn: async () => {
      return await getBrainRegionHierarchiesWithSpecies();
    },
    staleTime: Infinity,
    gcTime: Infinity,
    refetchOnWindowFocus: false,
    placeholderData: keepPreviousData,
    select: (response) => transformHierarchiesResponse(response),
  });

  return {
    remoteAvailableHierarchies: query.data,
    loading: query.isPending,
    error: query.error,
  };
}

export function useHierarchyRuntimeMetadataQuery() {
  const {
    remoteAvailableHierarchies,
    loading: loadingHierarchies,
    error: hierarchyError,
  } = useAvailableHierarchySpeciesQuery();
  const {
    data: atlasData,
    isPending: loadingAtlases,
    error: atlasError,
  } = useQuery({
    queryKey: keyBuilderAtlas.all(),
    queryFn: () => getBrainAtlases({}),
    staleTime: Infinity,
    gcTime: Infinity,
    refetchOnWindowFocus: false,
    placeholderData: keepPreviousData,
  });

  const atlasByHierarchyId = useMemo(() => mapAtlasByHierarchy(atlasData?.data), [atlasData?.data]);
  const runtimeHierarchies: Array<
    IHierarchyWithSpecies & {
      atlasId?: string;
      fallbackDefaultSelectedRegionId: string;
    }
  > = useMemo(
    () =>
      (remoteAvailableHierarchies ?? []).map((hierarchy) => {
        return {
          ...hierarchy,
          atlasId: atlasByHierarchyId.get(hierarchy.id),
          fallbackDefaultSelectedRegionId: getFallbackDefaultBrainRegionId(
            hierarchy.species.taxonomyId
          ),
        };
      }),
    [atlasByHierarchyId, remoteAvailableHierarchies]
  );

  const runtimeHierarchyById = useMemo(
    () => new Map(runtimeHierarchies.map((hierarchy) => [hierarchy.id, hierarchy])),
    [runtimeHierarchies]
  );

  return {
    runtimeHierarchies,
    runtimeHierarchyById,
    loading: loadingHierarchies || loadingAtlases,
    error: hierarchyError ?? atlasError,
  };
}

type RemotePreference = NonNullable<
  ViewerHierarchyPreferenceQuery['viewer']['preferences']['workspaceHierarchySpecies']
>;

/** The server preference in the shape the hierarchy store keeps (snake_case, lower-case mode). */
export function fromRemotePreference(
  preference: Omit<RemotePreference, '__typename'> | null | undefined
): IWorkspaceHierarchySpeciesPreference | undefined {
  if (!preference) return undefined;
  return {
    hierarchy_id: preference.hierarchyId,
    species_name: preference.speciesName,
    brain_region_id: preference.brainRegionId,
    brain_region_name: preference.brainRegionName,
    species_selection_mode:
      preference.speciesSelectionMode === 'ALL'
        ? SpeciesSelectionMode.All
        : SpeciesSelectionMode.Focused,
  };
}

export function toRemotePreference(
  preference: IWorkspaceHierarchySpeciesPreference
): RemotePreference {
  return {
    __typename: 'WorkspaceHierarchySpecies',
    hierarchyId: preference.hierarchy_id,
    speciesName: preference.species_name,
    brainRegionId: preference.brain_region_id,
    brainRegionName: preference.brain_region_name,
    speciesSelectionMode:
      preference.species_selection_mode === SpeciesSelectionMode.All ? 'ALL' : 'FOCUSED',
  };
}

/** `Preferences` has no id, so the answer is written onto the one viewer by hand. */
export function writeViewerPreferences(
  cache: ApolloCache,
  { data }: { data?: UpdateHierarchyPreferenceMutation | null }
) {
  const preferences = data?.updatePreferences.preferences;
  if (!preferences) return;
  cache.modify({
    id: cache.identify({ __typename: 'Viewer' }),
    fields: { preferences: () => preferences },
  });
}

/** A failed read leaves the preference unset, as if the user had none (the app's default). */
function useViewerPreference() {
  const { data, loading } = useApolloQuery(ViewerHierarchyPreferenceDocument);
  return {
    loading,
    preference: fromRemotePreference(data?.viewer.preferences.workspaceHierarchySpecies),
  };
}

export function useRemoteUserPreferenceHierarchySpeciesQuery() {
  const { preference, loading } = useViewerPreference();
  return { remoteUserPreferenceHierarchySpecies: preference, loading, error: null };
}

/**
 * parallel bootstrap queries for hierarchy list + user preference.
 */
export function useBrainRegionBootstrapQueries() {
  const { remoteAvailableHierarchies, loading, error } = useAvailableHierarchySpeciesQuery();
  const { preference, loading: loadingPreference } = useViewerPreference();
  return {
    isLoading: loading || loadingPreference,
    error: error ?? null,
    remoteAvailableHierarchies,
    remoteUserPreferenceHierarchySpecies: preference,
  };
}

/** Saves the preference without waiting. The cache shows it at once and rolls back on failure. */
export function useSaveHierarchyPreference() {
  const [update] = useMutation(UpdateHierarchyPreferenceDocument, {
    update: writeViewerPreferences,
  });
  return useCallback(
    (preference: IWorkspaceHierarchySpeciesPreference) => {
      const { __typename, ...workspaceHierarchySpecies } = toRemotePreference(preference);
      update({
        variables: { input: { workspaceHierarchySpecies } },
        optimisticResponse: {
          updatePreferences: {
            __typename: 'UpdatePreferencesPayload',
            preferences: {
              __typename: 'Preferences',
              workspaceHierarchySpecies: { __typename, ...workspaceHierarchySpecies },
            },
            errors: [],
          },
        },
      }).catch((error) => log('warn', 'Failed to save the hierarchy preference', error));
    },
    [update]
  );
}
