import { describe, expect, it } from 'vitest';

import {
  INVALID_CONFIGURATION_ERROR_CODE,
  LEGACY_SIMULATION_ERROR_CODE,
} from '@/features/scan-config/components/utils';
import { configurationUnavailableReason, hasResultsInstead } from '@/features/scan-config/helpers';

describe('configurationUnavailableReason', () => {
  it('shows nothing when the configuration is usable', () => {
    expect(configurationUnavailableReason({ invalid: false, missing: false })).toBeNull();
  });

  it('explains a historic campaign without a configuration', () => {
    expect(configurationUnavailableReason({ invalid: false, missing: true })).toBe(
      LEGACY_SIMULATION_ERROR_CODE
    );
  });

  it('explains an invalid saved configuration, and wins over a missing one', () => {
    expect(configurationUnavailableReason({ invalid: true, missing: false })).toBe(
      INVALID_CONFIGURATION_ERROR_CODE
    );
    expect(configurationUnavailableReason({ invalid: true, missing: true })).toBe(
      INVALID_CONFIGURATION_ERROR_CODE
    );
  });
});

describe('hasResultsInstead', () => {
  it('is true for a campaign with tabs', () => {
    expect(hasResultsInstead({ campaignId: 'campaign-1', hideTabs: false })).toBe(true);
  });

  it('is false for a duplicate with no campaign id yet', () => {
    expect(hasResultsInstead({ campaignId: '', hideTabs: false })).toBe(false);
  });

  it('is false when the tab strip is hidden', () => {
    expect(hasResultsInstead({ campaignId: 'campaign-1', hideTabs: true })).toBe(false);
  });
});
