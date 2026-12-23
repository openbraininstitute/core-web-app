import { match, P } from 'ts-pattern';

import { ProcessScanConfigTabs, ScanConfigActivity } from '@/features/scan-config/types';

import type { TScanConfigActivity, TScanConfigTabs } from '@/features/scan-config/types';

export function activityOf(type: string): TScanConfigActivity {
  return match(type)
    .with(P.string.endsWith('simulation'), () => ScanConfigActivity.Simulate)
    .with(P.string.includes('extraction'), () => ScanConfigActivity.Extract)
    .with(P.string.regex(/simplification|skeletonization/), () => ScanConfigActivity.Process)
    .with(P.string.includes('optimization'), () => ScanConfigActivity.Optimize)
    .with(P.string.includes('validation'), () => ScanConfigActivity.Validate)
    .otherwise(() => ScanConfigActivity.Build);
}

export function resultsTabOf(type?: string): TScanConfigTabs | undefined {
  return type?.includes('simplification')
    ? { __activity: ScanConfigActivity.Process, id: ProcessScanConfigTabs.simplifications }
    : undefined;
}
