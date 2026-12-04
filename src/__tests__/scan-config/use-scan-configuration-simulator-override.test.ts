import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  CircuitTargetSimulator,
  type TCircuitTargetSimulator,
} from '@/api/entitycore/types/entities/circuit';
import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import {
  type TUseScanConfigurationParams,
  useScanConfiguration,
} from '@/features/scan-config/components/hooks/use-scan-configuration';
import {
  ScanConfigActivity,
  ScanConfigUIElementDict,
  SchemaNameDict,
  type TScanConfigActivity,
  type TSupportedEntitiesForScanConfiguration,
} from '@/features/scan-config/types';
import {
  circuitSimulationConfigureBinding,
  extractCircuitConfigureBinding,
  resolveScanConfigFromIdType,
  resolveSimulatorScanConfigOverride,
  ScanConfigFromIdType,
} from '@/ui/segments/workflows/config/scan-config-binding';

import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';

const mocks = vi.hoisted(() => ({ fetched: {} as Record<string, unknown> }));

vi.mock('@/features/scan-config/components/atoms', () => ({
  useModelQuery: ({ id }: { id?: string }) => ({
    entity: id ? mocks.fetched[id] : undefined,
    isLoading: false,
    error: null,
  }),
}));
vi.mock('@/features/scan-config/components/hooks/schema', () => ({
  useObioneJsonSchema: ({ schemaName }: { schemaName?: string }) => ({
    schema: schemaName
      ? {
          properties: {
            initialize: {
              ui_element: ScanConfigUIElementDict.BlockSingle,
              properties: { circuit: { ui_element: ScanConfigUIElementDict.ModelIdentifier } },
            },
          },
        }
      : undefined,
    isLoading: false,
  }),
  useSchemaMappingConfiguration: () => ({ data: undefined, isLoading: false }),
}));

const NEST_CIRCUIT_ID = '11111111-1111-4111-8111-111111111111';

const brian2Circuit = {
  id: 'flywire',
  type: 'circuit',
  scale: 'whole_brain',
  target_simulator: 'Brian2',
} as unknown as TSupportedEntitiesForScanConfiguration;

const nestCircuit = {
  id: NEST_CIRCUIT_ID,
  type: 'circuit',
  scale: 'small',
  target_simulator: 'NEST',
} as unknown as TSupportedEntitiesForScanConfiguration;

const neuronCircuit = {
  id: 'nbs1',
  type: 'circuit',
  scale: 'small',
  target_simulator: 'NEURON',
} as unknown as TSupportedEntitiesForScanConfiguration;

const singleNeuronCircuit = (targetSimulator: string) =>
  ({
    id: 'synaptome',
    type: 'circuit',
    scale: 'single',
    target_simulator: targetSimulator,
  }) as unknown as TSupportedEntitiesForScanConfiguration;

function simulateScanConfig(browseType: TExtendedEntitiesTypeDict) {
  const isSingleNeuronCircuit = browseType === ExtendedEntitiesTypeDict.SingleNeuronCircuit;
  return {
    configureBinding: circuitSimulationConfigureBinding(browseType),
    schemaName: isSingleNeuronCircuit
      ? SchemaNameDict.MEModelWithSynapsesCircuitSimulationScanConfig
      : SchemaNameDict.CircuitSimulationScanConfig,
  };
}

function renderReady(params: Partial<TUseScanConfigurationParams>) {
  return renderHook(() =>
    useScanConfiguration({
      virtualLabId: 'vl',
      projectId: 'p',
      scanConfig: {
        configureBinding: extractCircuitConfigureBinding(),
        schemaName: SchemaNameDict.CircuitExtractionScanConfig,
      },
      ...params,
    })
  ).result.current.ready;
}

function render(activity: TScanConfigActivity, entity = brian2Circuit) {
  return renderReady({ activity, entity });
}

function renderSimulate(
  browseType: TExtendedEntitiesTypeDict,
  params: Partial<TUseScanConfigurationParams>
) {
  const scanConfig = simulateScanConfig(browseType);
  return renderReady({
    activity: ScanConfigActivity.Simulate,
    scanConfig,
    resolveSessionFromIdType: (type) =>
      resolveScanConfigFromIdType(scanConfig.configureBinding, type),
    ...params,
  });
}

describe('useScanConfiguration target_simulator override', () => {
  beforeEach(() => {
    mocks.fetched = {};
  });

  it('keeps the extraction form for a Brian2 circuit', () => {
    const ready = render(ScanConfigActivity.Extract);
    expect(ready?.schemaName).toBe(SchemaNameDict.CircuitExtractionScanConfig);
    expect(ready?.generatedEndpoint).toMatch(/circuit-extraction-scan-config-generate-grid$/);
  });

  it('switches a Brian2 circuit to the Brian2 form when simulating', () => {
    const ready = render(ScanConfigActivity.Simulate);
    expect(ready?.schemaName).toBe(SchemaNameDict.Brian2CircuitSimulationScanConfig);
  });

  it('switches a NEST circuit to the NEST form and endpoint when simulating', () => {
    const ready = render(ScanConfigActivity.Simulate, nestCircuit);
    expect(ready?.schemaName).toBe(SchemaNameDict.NestCircuitSimulationScanConfig);
    expect(ready?.generatedEndpoint).toMatch(
      /\/nest-circuit-simulation-scan-config-generate-grid$/
    );
  });

  it('keeps the extraction form for a NEST circuit', () => {
    const ready = render(ScanConfigActivity.Extract, nestCircuit);
    expect(ready?.schemaName).toBe(SchemaNameDict.CircuitExtractionScanConfig);
  });

  it('keeps the NEURON form and endpoint for a NEURON circuit when simulating', () => {
    const ready = renderSimulate(ExtendedEntitiesTypeDict.SmallMicrocircuit, {
      entity: neuronCircuit,
    });
    expect(ready?.schemaName).toBe(SchemaNameDict.CircuitSimulationScanConfig);
    expect(ready?.generatedEndpoint).toMatch(/\/circuit-simulation-scan-config-generate-grid$/);
  });

  it.each([
    ExtendedEntitiesTypeDict.SmallMicrocircuit,
    ExtendedEntitiesTypeDict.SingleNeuronCircuit,
  ])('reopens a saved NEST campaign in the NEST form from the %s workflow', (browseType) => {
    mocks.fetched = { [NEST_CIRCUIT_ID]: nestCircuit };

    const ready = renderSimulate(browseType, {
      initialConfig: {
        initialize: {
          circuit: { type: ScanConfigFromIdType.CircuitFromID, id_str: NEST_CIRCUIT_ID },
        },
      },
    });

    expect(ready?.entity).toBe(nestCircuit);
    expect(ready?.schemaName).toBe(SchemaNameDict.NestCircuitSimulationScanConfig);
    expect(ready?.generatedEndpoint).toMatch(
      /\/nest-circuit-simulation-scan-config-generate-grid$/
    );
  });

  it('references a single-neuron NEST circuit as a circuit, not as a synaptome', () => {
    const ready = renderSimulate(ExtendedEntitiesTypeDict.SingleNeuronCircuit, {
      entity: singleNeuronCircuit(CircuitTargetSimulator.Nest.key),
    });
    expect(ready?.schemaName).toBe(SchemaNameDict.NestCircuitSimulationScanConfig);
    expect(ready?.resolveSessionFromIdType?.(ExtendedEntitiesTypeDict.SingleNeuronCircuit)).toBe(
      ScanConfigFromIdType.CircuitFromID
    );
  });

  it.each([
    ['NEST', ExtendedEntitiesTypeDict.SmallMicrocircuit, nestCircuit],
    [
      'single-neuron NEST',
      ExtendedEntitiesTypeDict.SingleNeuronCircuit,
      singleNeuronCircuit(CircuitTargetSimulator.Nest.key),
    ],
  ])('turns Ask AI off for the %s form, which the agent has no key for', (_, browseType, entity) => {
    expect(renderSimulate(browseType, { entity })?.aiEnabled).toBe(false);
  });

  it.each([
    ['NEURON', ExtendedEntitiesTypeDict.SmallMicrocircuit, neuronCircuit],
    ['Brian2', ExtendedEntitiesTypeDict.SmallMicrocircuit, brian2Circuit],
    [
      'single-neuron NEURON',
      ExtendedEntitiesTypeDict.SingleNeuronCircuit,
      singleNeuronCircuit(CircuitTargetSimulator.Neuron.key),
    ],
  ])('keeps Ask AI on for the %s form', (_, browseType, entity) => {
    expect(renderSimulate(browseType, { entity })?.aiEnabled).toBe(true);
  });

  it('keeps the synaptome reference for a single-neuron NEURON circuit', () => {
    const ready = renderSimulate(ExtendedEntitiesTypeDict.SingleNeuronCircuit, {
      entity: singleNeuronCircuit(CircuitTargetSimulator.Neuron.key),
    });
    expect(ready?.schemaName).toBe(SchemaNameDict.MEModelWithSynapsesCircuitSimulationScanConfig);
    expect(ready?.resolveSessionFromIdType?.(ExtendedEntitiesTypeDict.SingleNeuronCircuit)).toBe(
      ScanConfigFromIdType.MEModelWithSynapsesCircuitFromID
    );
  });
});

describe('resolveSimulatorScanConfigOverride', () => {
  it('gives the NEST form to NEST circuits only', () => {
    for (const { key } of Object.values(CircuitTargetSimulator)) {
      const schemaName = resolveSimulatorScanConfigOverride(key)?.schemaName;
      expect(schemaName === SchemaNameDict.NestCircuitSimulationScanConfig).toBe(
        key === CircuitTargetSimulator.Nest.key
      );
    }
  });

  it('references the circuit as CircuitFromID for every overriding simulator', () => {
    for (const { key } of Object.values(CircuitTargetSimulator)) {
      const override = resolveSimulatorScanConfigOverride(key);
      if (override) {
        expect(override.fromIdType).toBe(ScanConfigFromIdType.CircuitFromID);
      }
    }
  });

  it.each([
    CircuitTargetSimulator.Neuron.key,
    'CORENEURON' as TCircuitTargetSimulator,
    null,
    undefined,
  ])('keeps the default form for %s', (targetSimulator) => {
    expect(resolveSimulatorScanConfigOverride(targetSimulator)).toBeNull();
  });
});
