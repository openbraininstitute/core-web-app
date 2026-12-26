import { describe, expect, it } from 'vitest';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { hasTablePane } from '@/features/scan-config/components/model-preview/helpers';
import { ScanConfigActivity } from '@/features/scan-config/types';

describe('hasTablePane', () => {
  it.each([
    [ScanConfigActivity.Simulate, ExtendedEntitiesTypeDict.Circuit],
    [ScanConfigActivity.Simulate, ExtendedEntitiesTypeDict.MemodelCircuit],
    [ScanConfigActivity.Simulate, ExtendedEntitiesTypeDict.Memodel],
    [ScanConfigActivity.Extract, ExtendedEntitiesTypeDict.Circuit],
    [ScanConfigActivity.Build, ExtendedEntitiesTypeDict.Circuit],
    [ScanConfigActivity.Process, ExtendedEntitiesTypeDict.Circuit],
  ])('lays out %s on %s in panes', (activity, entityType) => {
    expect(hasTablePane({ activity, entityType })).toBe(true);
  });

  it.each([
    [ScanConfigActivity.Build, ExtendedEntitiesTypeDict.Memodel],
    [ScanConfigActivity.Extract, ExtendedEntitiesTypeDict.ElectricalCellRecording],
    [ScanConfigActivity.Process, ExtendedEntitiesTypeDict.EMCellMesh],
    [ScanConfigActivity.Optimize, ExtendedEntitiesTypeDict.Emodel],
    [ScanConfigActivity.Validate, ExtendedEntitiesTypeDict.Emodel],
  ])('leaves %s on %s unboxed', (activity, entityType) => {
    expect(hasTablePane({ activity, entityType })).toBe(false);
  });
});
