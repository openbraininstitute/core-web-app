import { render, screen } from '@testing-library/react';
import { Provider } from 'jotai';
import { describe, expect, it, vi } from 'vitest';

import Left from '@/features/scan-config/components/ui-columns/left';
import { createScanConfigStore } from '@/features/scan-config/store';
import {
  type ConfigSchema,
  ScanConfigActivity,
  type TScanConfigActivity,
} from '@/features/scan-config/types';
import {
  ScanConfigErrorsProvider,
  ScanConfigStoreProvider,
} from '@/features/scan-config/use-config-store';

// The AI panel button only needs the panel-state atom and the prompt atom, both module-level.
// No AI provider is required to render the button.

const schema = {
  group_order: ['Mechanisms'],
  properties: {
    emodel_optimisation_parameters: {
      group: 'Mechanisms',
      group_order: 0,
      ui_element: 'emodel_optimisation_parameters',
    },
  },
} as unknown as ConfigSchema;

function renderLeft(
  aiEnabled: boolean,
  activity: TScanConfigActivity = ScanConfigActivity.Optimize
) {
  render(
    <Provider>
      <ScanConfigStoreProvider store={createScanConfigStore({})}>
        <ScanConfigErrorsProvider schema={schema}>
          <Left
            schema={schema}
            selectedRootElement="emodel_optimisation_parameters"
            setSelectedRootElement={vi.fn()}
            setConfig={vi.fn()}
            campaignId=""
            loading={false}
            selectedEntry=""
            setSelectedEntry={vi.fn()}
            setEditing={vi.fn()}
            readOnly
            newKey=""
            setNewKey={vi.fn()}
            isEditingKey={false}
            setIsEditingKey={vi.fn()}
            activity={activity}
            aiEnabled={aiEnabled}
            selectedMechanismsTab=""
            setSelectedMechanismsTab={vi.fn()}
          />
        </ScanConfigErrorsProvider>
      </ScanConfigStoreProvider>
    </Provider>
  );
}

describe('Left Ask AI button on Optimize', () => {
  it('shows the Ask AI button when aiEnabled is true', () => {
    renderLeft(true);
    expect(screen.getByText('Ask AI')).toBeInTheDocument();
  });

  it('hides the Ask AI button when aiEnabled is false', () => {
    renderLeft(false);
    expect(screen.queryByText('Ask AI')).not.toBeInTheDocument();
  });
});

describe('Left Ask AI button on Extract', () => {
  it('shows the Ask AI button when aiEnabled is true', () => {
    renderLeft(true, ScanConfigActivity.Extract);
    expect(screen.getByText('Ask AI')).toBeInTheDocument();
  });
});
