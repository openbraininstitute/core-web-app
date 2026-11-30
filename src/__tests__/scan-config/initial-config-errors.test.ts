import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useInitialConfigErrors } from '@/features/scan-config/components/hooks';

import type { Config } from '@/features/scan-config/types';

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
};

const context = { campaignId: 'campaign-1', schemaName: 'simulate' };

describe('useInitialConfigErrors', () => {
  beforeEach(() => {
    captureException.mockClear();
  });

  it('reports a saved config that uses a block the schema no longer has, once across rerenders', () => {
    const initialConfig = { stimuli: { vpm: { type: 'SpikeStimulus' } } } as unknown as Config;
    const { result, rerender } = renderHook(() =>
      useInitialConfigErrors({ initialConfig, schema, ...context })
    );
    rerender();

    expect(result.current?.length).toBeGreaterThan(0);
    expect(captureException).toHaveBeenCalledOnce();
    expect(captureException).toHaveBeenCalledWith(
      expect.any(Error),
      expect.objectContaining({
        tags: { schemaName: 'simulate' },
        extra: expect.objectContaining({ campaignId: 'campaign-1' }),
      })
    );
  });

  it('passes a valid saved config', () => {
    const initialConfig = {
      stimuli: { vpm: { type: 'PoissonSpikeStimulus' } },
    } as unknown as Config;
    const { result } = renderHook(() =>
      useInitialConfigErrors({ initialConfig, schema, ...context })
    );

    expect(result.current).toBeNull();
    expect(captureException).not.toHaveBeenCalled();
  });
});
