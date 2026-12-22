import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import { CircuitTargetSimulator } from '@/api/entitycore/types/entities/circuit';
import { createScanConfigStore } from '@/features/scan-config/store';
import { LeftColumn } from '@/features/scan-config/template/columns';
import { ScanConfigActivity } from '@/features/scan-config/types';
import {
  ScanConfigErrorsProvider,
  ScanConfigStoreProvider,
} from '@/features/scan-config/use-config-store';

import type { ScanConfigTemplateProps } from '@/features/scan-config/template/types';
import type { ScanConfigTemplateState } from '@/features/scan-config/template/use-scan-config-template';
import type { ConfigSchema, TScanConfigActivity } from '@/features/scan-config/types';

const schema = { group_order: [], properties: {} } as unknown as ConfigSchema;

const state = {
  selectedRootElement: '',
  setSelectedRootElement: vi.fn(),
  setConfig: vi.fn(),
  campaignId: '',
  loading: false,
  selectedEntry: '',
  setSelectedEntry: vi.fn(),
  editing: false,
  setEditing: vi.fn(),
  newKey: '',
  setNewKey: vi.fn(),
  isEditingKey: false,
  setIsEditingKey: vi.fn(),
  selectedMechanismsTab: '',
  setSelectedMechanismsTab: vi.fn(),
} as unknown as ScanConfigTemplateState;

function renderLeftColumn(activity: TScanConfigActivity, numberNeurons: number) {
  const props = {
    schema,
    activity,
    entity: {
      has_electrical_cell_models: true,
      number_neurons: numberNeurons,
      target_simulator: CircuitTargetSimulator.Neuron.key,
    },
  } as unknown as ScanConfigTemplateProps;

  render(
    <Provider>
      <ScanConfigStoreProvider store={createScanConfigStore({})}>
        <ScanConfigErrorsProvider schema={schema}>
          <LeftColumn props={props} state={state} />
        </ScanConfigErrorsProvider>
      </ScanConfigStoreProvider>
    </Provider>
  );
}

const submitButton = () => screen.getByTestId('scan-config-submit');
const tooltip = () => document.querySelector('[data-slot="tooltip-content"]');

describe('LeftColumn Generate button and the simulation limit', () => {
  it('is disabled and shows the reason for a simulation over the limit', async () => {
    renderLeftColumn(ScanConfigActivity.Simulate, 300_001);
    expect(submitButton()).toBeDisabled();

    fireEvent.focus(submitButton().parentElement as HTMLElement);
    await waitFor(() =>
      expect(tooltip()).toHaveTextContent(
        'The current simulation limit is 300,000 neurons with the NEURON simulator. This circuit has 300,001.'
      )
    );
  });

  it('stays enabled for a simulation at the limit', () => {
    renderLeftColumn(ScanConfigActivity.Simulate, 300_000);
    expect(submitButton()).toBeEnabled();
  });

  it('stays enabled for an extraction over the limit', () => {
    renderLeftColumn(ScanConfigActivity.Extract, 300_001);
    expect(submitButton()).toBeEnabled();
  });
});
