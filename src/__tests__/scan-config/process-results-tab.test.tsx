import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import ScanConfigTabsPanel from '@/features/scan-config/components/tabs';
import { ProcessScanConfigTabs, ScanConfigActivity } from '@/features/scan-config/types';

function renderProcessTabs(
  resultsTabId?:
    | typeof ProcessScanConfigTabs.skeletonizations
    | typeof ProcessScanConfigTabs.simplifications
) {
  render(
    <ScanConfigTabsPanel
      activity={ScanConfigActivity.Process}
      tab={{ __activity: ScanConfigActivity.Process, id: ProcessScanConfigTabs.configuration }}
      setTab={vi.fn()}
      disableResultsTab
      disableConfigurationTab={false}
      resultsTab={
        resultsTabId ? { __activity: ScanConfigActivity.Process, id: resultsTabId } : undefined
      }
      configuration={null}
      results={null}
    />
  );
}

const tabTestId = (id: string) => `scan-config-tab-${id}`;

describe('process results tab', () => {
  it.each([
    [undefined, ProcessScanConfigTabs.skeletonizations, ProcessScanConfigTabs.simplifications],
    [
      ProcessScanConfigTabs.skeletonizations,
      ProcessScanConfigTabs.skeletonizations,
      ProcessScanConfigTabs.simplifications,
    ],
    [
      ProcessScanConfigTabs.simplifications,
      ProcessScanConfigTabs.simplifications,
      ProcessScanConfigTabs.skeletonizations,
    ],
  ])('shows one results tab for resultsTab=%s', (resultsTabId, shown, hidden) => {
    renderProcessTabs(resultsTabId);

    expect(screen.getByTestId(tabTestId(ProcessScanConfigTabs.configuration))).toBeInTheDocument();
    expect(screen.getByTestId(tabTestId(shown))).toBeDisabled();
    expect(screen.queryByTestId(tabTestId(hidden))).not.toBeInTheDocument();
  });
});
