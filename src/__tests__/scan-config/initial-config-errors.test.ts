import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  reportInvalidConfig,
  useInitialConfigErrors,
} from '@/features/scan-config/components/hooks';

import type { ErrorObject } from 'ajv';
import type { Config, ConfigSchema } from '@/features/scan-config/types';

const { captureException } = vi.hoisted(() => ({ captureException: vi.fn() }));
vi.mock('@sentry/nextjs', () => ({ captureException }));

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

describe('useInitialConfigErrors', () => {
  it('returns the schema errors of a saved config that uses a block the schema no longer has', () => {
    const initialConfig = { stimuli: { vpm: { type: 'SpikeStimulus' } } } as unknown as Config;
    const { result, rerender } = renderHook(() =>
      useInitialConfigErrors({ initialConfig, schema })
    );
    rerender();

    expect(result.current?.length).toBeGreaterThan(0);
  });

  it('returns null for a valid saved config', () => {
    const initialConfig = {
      stimuli: { vpm: { type: 'PoissonSpikeStimulus' } },
    } as unknown as Config;
    const { result } = renderHook(() => useInitialConfigErrors({ initialConfig, schema }));

    expect(result.current).toBeNull();
  });
});

describe('reportInvalidConfig', () => {
  beforeEach(() => {
    captureException.mockClear();
  });

  it('reports a saved config once, however many renders ask for it', () => {
    const loadedConfig = { stimuli: { vpm: { type: 'SpikeStimulus' } } } as unknown as Config;
    const errors = [{ message: 'must be object' }] as unknown as ErrorObject[];
    const context = { schema, campaignId: 'campaign-1', schemaName: 'simulate' };

    reportInvalidConfig(loadedConfig, errors, context);
    reportInvalidConfig(loadedConfig, errors, context);

    expect(captureException).toHaveBeenCalledOnce();
    expect(captureException).toHaveBeenCalledWith(
      expect.any(Error),
      expect.objectContaining({
        tags: { schemaName: 'simulate' },
        extra: expect.objectContaining({ campaignId: 'campaign-1' }),
      })
    );
  });
});
