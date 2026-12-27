import { act, renderHook } from '@testing-library/react';
import { type OnUrlUpdateFunction, withNuqsTestingAdapter } from 'nuqs/adapters/testing';
import { describe, expect, it, vi } from 'vitest';

import { useHierarchyBrainRegionUrlState } from '@/features/brain-region-hierarchy/context';
import { SpeciesSelectionMode } from '@/features/brain-region-hierarchy/types';

describe('useHierarchyBrainRegionUrlState', () => {
  it('writes the region into the address without asking the server for the page again', async () => {
    const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
    const { result } = renderHook(() => useHierarchyBrainRegionUrlState(), {
      wrapper: withNuqsTestingAdapter({ searchParams: '?s=all', onUrlUpdate, hasMemory: true }),
    });

    await act(async () => {
      await result.current.setUrlState({
        hierarchyId: 'h-mouse',
        brainRegionId: 'br-cortex',
        speciesMode: SpeciesSelectionMode.Focused,
      });
    });

    expect(onUrlUpdate).toHaveBeenCalledOnce();
    const [{ queryString, options }] = onUrlUpdate.mock.calls[0];
    expect(Object.fromEntries(new URLSearchParams(queryString))).toEqual({
      h_id: 'h-mouse',
      br_id: 'br-cortex',
      s: 'focused',
    });
    expect(options.shallow).toBe(true);
  });
});
