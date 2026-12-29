import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SelectRecordableIonChannelVariable } from '@/features/scan-config/components/ui-elements/recordable-ion-channel-variable';
import { createScanConfigStore } from '@/features/scan-config/store';
import { ScanConfigStoreProvider } from '@/features/scan-config/use-config-store';

import type { ComponentProps } from 'react';
import type { Config } from '@/features/scan-config/types';

const get = vi.hoisted(() => vi.fn());

vi.mock('@/api/one/utils', () => ({ obioneApi: async () => ({ get }) }));
vi.mock('@/ui/hooks/use-workspace', () => ({
  useWorkspace: () => ({ virtualLabId: 'lab', projectId: 'project' }),
}));

type TProps = ComponentProps<typeof SelectRecordableIonChannelVariable>;

const TYPE = 'IonChannelVariableForRecording';
const MODELS = {
  ion_channel_models: {
    potassium: { ion_channel_model: { type: 'IonChannelModelFromID', id_str: 'channel-k' } },
    empty: { ion_channel_model: null },
  },
} as unknown as Config;
const variable = (id: string | null, channel: string | null, name: string) => ({
  ion_channel_id: id,
  channel_name: channel,
  variable_name: name,
  unit: 'mA/cm2',
});
const RESPONSE = {
  RecordableVariables: {
    k: [variable('channel-k', 'StochKv3', 'ik'), variable('channel-k', 'StochKv3', 'gk')],
    general: [variable(null, null, 'v')],
  },
};

const onChange = vi.fn();

function renderField(config: Config, props: Partial<TProps> = {}) {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ScanConfigStoreProvider store={createScanConfigStore(config)}>
        <SelectRecordableIonChannelVariable
          value={null}
          onChange={onChange}
          disabled={false}
          paramSchema={
            {
              property: 'RecordableVariables',
              properties: { type: { const: TYPE } },
            } as TProps['paramSchema']
          }
          schema={
            {
              property_endpoints: { IonChannelModel: '/mapped-ion-channel-properties' },
            } as unknown as TProps['schema']
          }
          {...props}
        />
      </ScanConfigStoreProvider>
    </QueryClientProvider>
  );
  return screen.getByRole('combobox');
}

const open = (combobox: HTMLElement) => fireEvent.keyDown(combobox, { key: 'Enter' });

beforeEach(() => {
  onChange.mockReset();
  get.mockReset().mockResolvedValue(RESPONSE);
});

describe('SelectRecordableIonChannelVariable', () => {
  it('asks for an ion channel model first', () => {
    expect(renderField({})).toBeDisabled();
    expect(screen.getByText(/at least one ion channel model must be added/i)).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it('lists the variables of the chosen channels and stores the picked one', async () => {
    open(renderField(MODELS));
    fireEvent.click(await screen.findByRole('button', { name: /StochKv3/ }));
    fireEvent.keyDown(screen.getByRole('option', { name: /^gk/ }), { key: 'Enter' });

    expect(get).toHaveBeenCalledWith(
      '/declared/mapped-ion-channel-properties',
      expect.objectContaining({ queryParams: { ion_channel_ids: ['channel-k'] } })
    );
    expect(onChange).toHaveBeenCalledExactlyOnceWith({
      ion_channel_id: 'channel-k',
      variable_name: 'gk',
      type: TYPE,
    });
  });

  it('shows the stored variable with its channel', async () => {
    const combobox = renderField(MODELS, {
      value: { ion_channel_id: 'channel-k', variable_name: 'ik', type: TYPE },
    });

    await waitFor(() => expect(combobox).toHaveTextContent(/StochKv3.*ik/));
  });

  it('names a group without a channel by its key', async () => {
    const combobox = renderField(MODELS, {
      value: { ion_channel_id: null, variable_name: 'v', type: TYPE },
    });

    await waitFor(() => expect(combobox).toHaveTextContent(/general.*v/));
  });

  it('says so when the variables cannot be loaded', async () => {
    get.mockRejectedValue(new Error('server error'));
    open(renderField(MODELS));

    expect(await screen.findByText('could not be loaded.')).toBeInTheDocument();
  });
});
