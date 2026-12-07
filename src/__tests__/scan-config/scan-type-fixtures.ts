import { ScanConfigUIElementDict } from '@/features/scan-config/types';

import type { Config, ConfigSchema } from '@/features/scan-config/types';

const ONE_OR_SEVERAL = (title: string) => ({
  title,
  anyOf: [{ type: 'number' }, { type: 'array', items: { type: 'number' } }],
});

export const SCAN_SCHEMA = {
  properties: {
    type: { const: 'CircuitSimulationScanConfig' },
    scan_type: {
      anyOf: [{ enum: ['grid', 'coupled'], type: 'string' }, { type: 'null' }],
      ui_hidden: true,
    },
    initialize: {
      title: 'Initialize',
      ui_element: ScanConfigUIElementDict.BlockSingle,
      properties: { simulation_length: ONE_OR_SEVERAL('Duration'), name: { title: 'Name' } },
    },
    stimuli: {
      title: 'Stimuli',
      ui_element: ScanConfigUIElementDict.BlockDictionary,
      additionalProperties: {
        oneOf: [
          {
            properties: {
              type: { const: 'ConstantCurrentClampSomaticStimulus' },
              amplitude: ONE_OR_SEVERAL('Amplitude'),
            },
          },
          {
            properties: {
              type: { const: 'SEClamp' },
              voltage_levels: {
                title: 'Voltage levels',
                ui_element: ScanConfigUIElementDict.VoltageDuration,
              },
            },
          },
        ],
      },
    },
  },
} as unknown as ConfigSchema;

export const scanConfig = (extra: Config = {}): Config => ({
  type: 'CircuitSimulationScanConfig',
  initialize: { simulation_length: [100, 200, 300], name: 'run' },
  stimuli: {
    'Stimulus 1': { type: 'ConstantCurrentClampSomaticStimulus', amplitude: [0.1, 0.2] },
    clamp: { type: 'SEClamp', voltage_levels: [{ voltage: [-70, -60], duration: 10 }] },
  },
  ...extra,
});
