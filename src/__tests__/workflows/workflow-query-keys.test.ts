import { describe, expect, it } from 'vitest';

import { keyBuilder } from '@/ui/use-query-keys/workspace';

describe('the workflow-run query keys', () => {
  it('keep the scan-rows key of campaign-status-cell, so both share the cached rows', () => {
    const context = { virtualLabId: 'v', projectId: 'p' };

    expect(keyBuilder.campaignScanRows({ campaignId: 'c', context })).toEqual([
      'campaign-scan-rows',
      { campaignId: 'c', context },
    ]);
  });
});
