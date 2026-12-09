import { render, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { INVALID_CONFIGURATION_ERROR_CODE } from '@/features/scan-config/components/utils';
import {
  ScanConfigCampaignOriginActionDict,
  ScanConfigResultsTab,
} from '@/features/scan-config/helpers';
import { ScanConfigTemplate } from '@/features/scan-config/template';
import { useScanConfigTemplate } from '@/features/scan-config/template/use-scan-config-template';
import { ScanConfigActivity } from '@/features/scan-config/types';

import type { ScanConfigTemplateProps } from '@/features/scan-config/template/types';
import type { Config, ConfigSchema } from '@/features/scan-config/types';

const { captureException, configEffects, tabsPanel } = vi.hoisted(() => ({
  captureException: vi.fn(),
  configEffects: vi.fn(() => null),
  tabsPanel: vi.fn((_props: { configuration: unknown; disableConfigurationTab: boolean }) => null),
}));
vi.mock('@sentry/nextjs', () => ({ captureException }));
vi.mock('@/features/scan-config/template/config-effects', () => ({
  ScanConfigConfigEffects: configEffects,
}));
vi.mock('@/features/scan-config/components/tabs', () => ({ ScanConfigTabsPanel: tabsPanel }));
// react-pdf pulls in the pdfjs worker, which jsdom cannot run; the results tabs never render here
vi.mock('react-pdf', () => ({
  pdfjs: { GlobalWorkerOptions: {}, version: '0.0.0' },
  Document: () => null,
  Page: () => null,
}));

vi.mock('@/features/scan-config/hooks/use-scan-config-tab', () => ({
  useScanConfigTab: (_activity: unknown, defaultTab: unknown) => [defaultTab, vi.fn()],
}));

const schema = {
  type: 'object',
  properties: {
    type: { const: 'DemoScanConfig' },
    stimuli: {
      type: 'object',
      additionalProperties: {
        oneOf: [{ type: 'object', properties: { type: { const: 'PoissonSpikeStimulus' } } }],
      },
    },
  },
} as unknown as ConfigSchema;

// a block ObiOne has since removed; a new object per call, since reports are keyed by it
const invalidConfig = (): Config =>
  ({ stimuli: { vpm: { type: 'SpikeStimulus' } } }) as unknown as Config;

function templateProps(overrides: Partial<ScanConfigTemplateProps>): ScanConfigTemplateProps {
  return {
    entity: undefined,
    initialConfig: invalidConfig(),
    readOnly: true,
    activity: ScanConfigActivity.Simulate,
    schema,
    schemaName: 'simulate',
    ...overrides,
  } as unknown as ScanConfigTemplateProps;
}

const reportedFor = (campaignId: string) =>
  expect(captureException).toHaveBeenCalledWith(
    expect.any(Error),
    expect.objectContaining({ extra: expect.objectContaining({ campaignId }) })
  );

describe('useScanConfigTemplate with a saved config the schema rejects', () => {
  beforeEach(() => {
    captureException.mockClear();
  });

  it('throws for a duplicate, reporting the campaign it was copied from', () => {
    const props = templateProps({
      campaignOriginAction: ScanConfigCampaignOriginActionDict.Duplicate,
      origin: 'campaign-1',
    });

    expect(() => renderHook(() => useScanConfigTemplate(props))).toThrow(
      'Invalid campaign configuration'
    );
    expect(captureException).toHaveBeenCalledOnce();
    reportedFor('campaign-1');
  });

  it('opens a campaign on its results tab, runs or not, and reports it once', () => {
    const props = templateProps({ origin: 'campaign-1' });

    const { result, rerender } = renderHook(() => useScanConfigTemplate(props));
    rerender();

    expect(result.current.configurationUnavailableReason).toBe(INVALID_CONFIGURATION_ERROR_CODE);
    expect(result.current.tab).toEqual(ScanConfigResultsTab[ScanConfigActivity.Simulate]);
    expect(captureException).toHaveBeenCalledOnce();
    reportedFor('campaign-1');
  });
});

describe('ScanConfigTemplate with a saved config the schema rejects', () => {
  beforeEach(() => {
    configEffects.mockClear();
    tabsPanel.mockClear();
  });

  it('runs no config effects and hands the tabs no configuration', () => {
    render(<ScanConfigTemplate {...templateProps({ origin: 'campaign-1' })} />);

    expect(configEffects).not.toHaveBeenCalled();
    expect(tabsPanel.mock.lastCall?.[0]).toMatchObject({
      configuration: null,
      disableConfigurationTab: true,
    });
  });

  it('runs the effects and hands the tabs the configuration for a valid config', () => {
    const valid = { stimuli: { vpm: { type: 'PoissonSpikeStimulus' } } } as unknown as Config;
    render(
      <ScanConfigTemplate {...templateProps({ origin: 'campaign-1', initialConfig: valid })} />
    );

    expect(configEffects).toHaveBeenCalled();
    expect(tabsPanel.mock.lastCall?.[0].configuration).not.toBeNull();
  });
});
