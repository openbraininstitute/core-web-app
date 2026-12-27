import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react';
import { createStore, Provider, useAtomValue } from 'jotai';
import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FirstSpeciesMode } from '@/features/brain-region-hierarchy/components/first-species-mode';
import {
  hierarchyRegistrySyncSettledAtom,
  speciesSelectionModeAtom,
} from '@/features/brain-region-hierarchy/context';
import { resolveFirstSelection } from '@/features/brain-region-hierarchy/helpers';
import { SpeciesSelectionMode } from '@/features/brain-region-hierarchy/types';
import { keyBuilderHierarchy } from '@/ui/use-query-keys/atlas';

import type { IWorkspaceHierarchySpeciesPreference } from '@/features/brain-region-hierarchy/types';

const { All, Focused } = SpeciesSelectionMode;

function preference(
  overrides: Partial<IWorkspaceHierarchySpeciesPreference> = {}
): IWorkspaceHierarchySpeciesPreference {
  return {
    hierarchy_id: 'h-mouse',
    species_name: 'Mus musculus',
    brain_region_id: 'br-cortex',
    brain_region_name: 'Cortex',
    species_selection_mode: Focused,
    ...overrides,
  };
}

const savedAll = preference({
  hierarchy_id: null,
  brain_region_id: null,
  species_selection_mode: All,
});

describe('resolveFirstSelection', () => {
  it.each([
    [
      'the region of the address',
      { hierarchyId: 'h', brainRegionId: 'br' },
      savedAll,
      Focused,
      'br',
    ],
    [
      'a species without a region',
      { hierarchyId: 'h', brainRegionId: '' },
      savedAll,
      Focused,
      null,
    ],
    ['all species in the address', { speciesMode: All }, preference(), All, null],
    ['the saved region', {}, preference(), Focused, 'br-cortex'],
    [
      'a saved region without a mode',
      {},
      preference({ species_selection_mode: undefined }),
      Focused,
      'br-cortex',
    ],
    ['saved all species', {}, savedAll, All, null],
    ['nothing saved', {}, null, All, null],
  ])('takes %s', (_, address, saved, mode, brainRegionId) => {
    expect(resolveFirstSelection({ ...address, preference: saved })).toEqual({
      mode,
      brainRegionId,
    });
  });

  it('is open while the saved choice is not known', () => {
    expect(resolveFirstSelection({ preference: undefined })).toBeNull();
    expect(resolveFirstSelection({ speciesMode: All, preference: undefined })?.mode).toBe(All);
  });
});

function Mode() {
  return <p>{useAtomValue(speciesSelectionModeAtom)}</p>;
}

function setUp({
  address = '',
  saved,
}: {
  address?: string;
  saved?: IWorkspaceHierarchySpeciesPreference | null;
} = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { enabled: false } } });
  if (saved !== undefined) {
    queryClient.setQueryData(
      keyBuilderHierarchy.hierarchyPreference(),
      saved && { data: { preference: saved } }
    );
  }
  const store = createStore();
  const page = (
    <NuqsTestingAdapter searchParams={address}>
      <QueryClientProvider client={queryClient}>
        <Provider store={store}>
          <FirstSpeciesMode>
            <Mode />
          </FirstSpeciesMode>
        </Provider>
      </QueryClientProvider>
    </NuqsTestingAdapter>
  );
  return { page, store };
}

describe('FirstSpeciesMode', () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it.each([
    ['?s=all', preference(), All],
    ['?h_id=h-human&br_id=br-human', savedAll, Focused],
    ['', savedAll, All],
    ['', preference(), Focused],
    ['', null, All],
    ['', undefined, Focused],
  ])('the server draws %s with the right mode', (address, saved, mode) => {
    expect(renderToString(setUp({ address, saved }).page)).toBe(`<p>${mode}</p>`);
  });

  it('the browser takes the page over with the same mode', async () => {
    const onRecoverableError = vi.fn();
    const container = document.body.appendChild(document.createElement('div'));
    container.innerHTML = renderToString(setUp({ saved: savedAll }).page);
    const { page, store } = setUp({ saved: savedAll });

    const root = await act(async () => hydrateRoot(container, page, { onRecoverableError }));

    expect(container).toHaveTextContent(All);
    expect(store.get(speciesSelectionModeAtom)).toBe(All);
    expect(onRecoverableError).not.toHaveBeenCalled();
    await act(async () => root.unmount());
  });

  it('leaves the mode alone when the page opens after a click', () => {
    const { page } = setUp({ saved: savedAll });
    render(page);
    expect(screen.getByText(Focused)).toBeInTheDocument();
  });

  it('leaves a settled choice alone', () => {
    const { page, store } = setUp({ saved: savedAll });
    store.set(hierarchyRegistrySyncSettledAtom, true);
    expect(renderToString(page)).toBe(`<p>${Focused}</p>`);
  });
});
