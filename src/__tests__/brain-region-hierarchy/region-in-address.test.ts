import { describe, expect, it } from 'vitest';

import { isRegionInAddress } from '@/features/brain-region-hierarchy/url-boundary-state';

describe('isRegionInAddress', () => {
  it('refuses a region the address has already left', () => {
    expect(isRegionInAddress('old', '?br_id=new')).toBe(false);
  });

  it('accepts the region of the address, or an address without one', () => {
    expect(isRegionInAddress('new', '?br_id=new')).toBe(true);
    expect(isRegionInAddress('old', '?h_id=1')).toBe(true);
  });
});
