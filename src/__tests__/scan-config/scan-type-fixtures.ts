import { ScanConfigUIElementDict } from '@/features/scan-config/types';

import type { Config, ConfigSchema } from '@/features/scan-config/types';

const ONE_OR_SEVERAL = (title: string) => ({
  title,
  anyOf: [{ type: 'number' }, { type: 'array', items: { type: 'number' } }],
});

/** As obi-one's OpenAPI document gives it once dereferenced: FastAPI drops the `null` default. */
export const SCAN_TYPE = {
  anyOf: [{ enum: ['grid', 'coupled'], title: 'ScanType', type: 'string' }, { type: 'null' }],
  title: 'Scan type',
  ui_hidden: true,
};

export const SCAN_SCHEMA = {
  properties: {
    type: { const: 'CircuitSimulationScanConfig' },
    scan_type: SCAN_TYPE,
    initialize: {
      title: 'Initialize',
      ui_element: ScanConfigUIElementDict.BlockSingle,
      properties: {
        simulation_length: ONE_OR_SEVERAL('Duration'),
        name: { title: 'Name' },
        section_types: {
          title: 'Section types',
          anyOf: [
            { type: 'array', items: { type: 'integer' } },
            { type: 'array', items: { type: 'array', items: { type: 'integer' } } },
            { type: 'null' },
          ],
        },
      },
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
