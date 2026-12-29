import { render } from '@testing-library/react';
import { Activity } from 'react';
import { describe, expect, it } from 'vitest';

import { ScanConfigTabsPanel } from '@/features/scan-config/components/tabs';
import { BaseScanConfigTabs, ScanConfigActivity } from '@/features/scan-config/types';

function Page({ mode }: { mode: 'visible' | 'hidden' }) {
  return (
    <Activity mode={mode}>
      <ScanConfigTabsPanel
        tab={{ __activity: ScanConfigActivity.Simulate, id: BaseScanConfigTabs.configuration }}
        setTab={() => {}}
        activity={ScanConfigActivity.Simulate}
        disableResultsTab
        disableConfigurationTab={false}
        configuration={<div>form</div>}
        results={<div>results</div>}
      />
    </Activity>
  );
}

const marks = () => document.querySelectorAll('[data-scan-config-tabs]').length;

describe('the mark that gives a workflow editor its page layout', () => {
  it('is there while the editor shows and goes when its page is kept hidden', () => {
    const { rerender, unmount } = render(<Page mode="visible" />);
    expect(marks()).toBe(1);

    rerender(<Page mode="hidden" />);
    expect(marks()).toBe(0);

    rerender(<Page mode="visible" />);
    expect(marks()).toBe(1);

    unmount();
    expect(marks()).toBe(0);
  });
});
