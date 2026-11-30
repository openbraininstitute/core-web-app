import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { useConfigValidator } from '@/features/scan-config/components/hooks';

import type { Config, ConfigSchema } from '@/features/scan-config/types';

const SCHEMA = {
  type: 'object',
  required: ['info', 'initialize'],
  properties: {
    info: {
      ui_element: 'block_info',
      type: 'object',
      required: ['campaign_name', 'campaign_description'],
      properties: {
        campaign_name: { type: ['string', 'null'] },
        campaign_description: { type: ['string', 'null'] },
      },
    },
    initialize: {
      ui_element: 'block_single',
      type: 'object',
      required: ['simulation_length'],
      properties: { simulation_length: { type: 'number' } },
    },
  },
} as unknown as ConfigSchema;

describe('useConfigValidator on a saved config', () => {
  it('opens a saved config that has no campaign name or description', () => {
    const initialConfig = { initialize: { simulation_length: 3000 } } as unknown as Config;

    expect(() =>
      renderHook(() => useConfigValidator({ initialConfig, schema: SCHEMA }))
    ).not.toThrow();
  });

  it('still fails a saved config with another error', () => {
    const initialConfig = {
      info: { campaign_name: 'a', campaign_description: 'b' },
      initialize: {},
    } as unknown as Config;

    expect(() => renderHook(() => useConfigValidator({ initialConfig, schema: SCHEMA }))).toThrow(
      'Invalid campaign configuration'
    );
  });
});
