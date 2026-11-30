import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { INVALID_CONFIGURATION_ERROR_CODE } from '@/features/scan-config/components/utils';
import {
  ScanConfigCampaignOriginActionDict,
  ScanConfigResultsTab,
} from '@/features/scan-config/helpers';
import { useScanConfigTemplate } from '@/features/scan-config/template/use-scan-config-template';
import { ScanConfigActivity } from '@/features/scan-config/types';

import type { ScanConfigTemplateProps } from '@/features/scan-config/template/types';
import type { Config, ConfigSchema } from '@/features/scan-config/types';

const { captureException } = vi.hoisted(() => ({ captureException: vi.fn() }));
vi.mock('@sentry/nextjs', () => ({ captureException }));

vi.mock('@/features/scan-config/hooks/use-scan-config-tab', () => ({
  useScanConfigTab: (_activity: unknown, defaultTab: unknown) => [defaultTab, vi.fn()],
}));

const schema = {
  type: 'object',
  properties: {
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

describe('useScanConfigTemplate with a saved config the schema rejects', () => {
  beforeEach(() => {
    captureException.mockClear();
  });

  it('throws and reports a duplicate, which has no campaign to show instead', () => {
    const props = templateProps({
      campaignOriginAction: ScanConfigCampaignOriginActionDict.Duplicate,
      origin: 'campaign-1',
    });

    expect(() => renderHook(() => useScanConfigTemplate(props))).toThrow(
      'Invalid campaign configuration'
    );
    expect(captureException).toHaveBeenCalledOnce();
  });

  it('opens a campaign on its results with the configuration unavailable, and reports it once', () => {
    const props = templateProps({ origin: 'campaign-1' });

    const { result, rerender } = renderHook(() => useScanConfigTemplate(props));
    rerender();

    expect(result.current.configurationUnavailableReason).toBe(INVALID_CONFIGURATION_ERROR_CODE);
    expect(result.current.tab).toEqual(ScanConfigResultsTab[ScanConfigActivity.Simulate]);
    expect(captureException).toHaveBeenCalledOnce();
  });
});
