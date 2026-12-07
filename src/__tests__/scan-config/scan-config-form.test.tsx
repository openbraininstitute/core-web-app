import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createPortal } from 'react-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const generateScanConfigCampaign = vi.fn();

vi.mock('@/api/one/scan-config', () => ({
  generateScanConfigCampaign: (...args: unknown[]) => generateScanConfigCampaign(...args),
}));
vi.mock('@/ui/hooks/use-workspace', () => ({
  useWorkspace: () => ({ virtualLabId: 'lab', projectId: 'project' }),
}));

import GenerateConfigButton from '@/features/scan-config/components/generate-config-button';
import { ScanConfigForm } from '@/features/scan-config/components/scan-config-form';
import { createScanConfigStore } from '@/features/scan-config/store';
import { ScanConfigActivity } from '@/features/scan-config/types';
import {
  ScanConfigErrorsProvider,
  ScanConfigStoreProvider,
} from '@/features/scan-config/use-config-store';

import type { ReactNode } from 'react';
import type { Config, ConfigSchema } from '@/features/scan-config/types';

const SCHEMA = {
  type: 'object',
  properties: {
    info: { type: 'object', properties: { campaign_name: { type: 'string', minLength: 1 } } },
  },
} as unknown as ConfigSchema;

const INFO_SCHEMA = {
  type: 'object',
  properties: {
    info: {
      ui_element: 'block_info',
      type: 'object',
      required: ['campaign_name', 'campaign_description'],
      properties: {
        campaign_name: { type: 'string', minLength: 1, maxLength: 10 },
        campaign_description: { type: 'string', minLength: 1 },
      },
    },
  },
} as unknown as ConfigSchema;

const EMPTY_INFO = { info: { campaign_name: null, campaign_description: null } } as Config;

function renderForm({
  config = { info: { campaign_name: 'name' } },
  campaignId = '',
  extra,
  schema = SCHEMA,
}: {
  config?: Config;
  campaignId?: string;
  extra?: ReactNode;
  schema?: ConfigSchema;
} = {}) {
  const store = createScanConfigStore(config);
  const setCampaignId = vi.fn();
  const setLoading = vi.fn();
  const setTab = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ScanConfigStoreProvider store={store}>
        <ScanConfigErrorsProvider schema={schema}>
          <ScanConfigForm
            loading={false}
            campaignId={campaignId}
            setCampaignId={setCampaignId}
            setLoading={setLoading}
            setTab={setTab}
            activity={ScanConfigActivity.Simulate}
            generatedApiUrl="/generate"
            entityType="circuit"
            schema={schema}
          >
            {extra}
            <input aria-label="Campaign name" />
            <textarea aria-label="Notes" />
            <GenerateConfigButton
              loading={false}
              campaignId={campaignId}
              activity={ScanConfigActivity.Simulate}
            />
          </ScanConfigForm>
        </ScanConfigErrorsProvider>
      </ScanConfigStoreProvider>
    </QueryClientProvider>
  );

  return { store, setCampaignId, setLoading, setTab };
}

const submitButton = () => screen.getByTestId('scan-config-submit') as HTMLButtonElement;

describe('ScanConfigForm', () => {
  beforeEach(() => {
    generateScanConfigCampaign.mockReset();
    generateScanConfigCampaign.mockResolvedValue('campaign-1');
  });

  it('is a form with a name, and Generate is its submit button', () => {
    renderForm();

    expect(screen.getByRole('form')).toHaveAccessibleName();
    expect(submitButton().type).toBe('submit');
    expect(submitButton().form).toBe(screen.getByRole('form'));
  });

  it('generates with the latest config when Generate is clicked', async () => {
    const { store, setCampaignId, setLoading } = renderForm();
    store.set({ info: { campaign_name: 'latest' } });

    fireEvent.click(submitButton());

    await waitFor(() => expect(setCampaignId).toHaveBeenCalledWith('campaign-1'));
    expect(generateScanConfigCampaign).toHaveBeenCalledTimes(1);
    expect(generateScanConfigCampaign.mock.calls[0]?.[0]).toMatchObject({
      config: { info: { campaign_name: 'latest' } },
      generatedApiUrl: '/generate',
    });
    expect(setLoading).toHaveBeenNthCalledWith(1, true);
    expect(setLoading).toHaveBeenLastCalledWith(false);
  });

  it('asks obi-one for the number of configurations of a coupled scan, not a grid', async () => {
    const schema = {
      properties: {
        ...SCHEMA.properties,
        scan_type: { anyOf: [{ type: 'string' }, { type: 'null' }], ui_hidden: true },
        stimuli: {
          ui_element: 'block_single',
          properties: { amplitude: { anyOf: [{ type: 'number' }, { type: 'array' }] } },
        },
      },
    } as unknown as ConfigSchema;
    const { store, setCampaignId } = renderForm({ schema });
    store.set({ info: { campaign_name: 'name' }, stimuli: { amplitude: [0.1, 0.2, 0.3] } });

    fireEvent.click(submitButton());
    await waitFor(() => expect(setCampaignId).toHaveBeenCalledTimes(1));
    store.set((config) => ({ ...config, scan_type: 'coupled' }));
    fireEvent.click(submitButton());
    await waitFor(() => expect(setCampaignId).toHaveBeenCalledTimes(2));

    expect(
      generateScanConfigCampaign.mock.calls.map(([args]) => args.expectedCoordinateCount)
    ).toEqual([undefined, 3]);
  });

  it('does not generate when Enter is pressed in a text input', () => {
    renderForm();
    const input = screen.getByLabelText('Campaign name');

    const notCancelled = fireEvent.keyDown(input, { key: 'Enter' });

    expect(notCancelled).toBe(false);
    expect(generateScanConfigCampaign).not.toHaveBeenCalled();
  });

  it('does not generate when Enter is pressed in an input that stops the key from bubbling', () => {
    renderForm({
      extra: <input aria-label="Entry name" onKeyDown={(event) => event.stopPropagation()} />,
    });

    expect(fireEvent.keyDown(screen.getByLabelText('Entry name'), { key: 'Enter' })).toBe(false);
  });

  it('leaves Enter alone in an input of another form drawn through a portal', () => {
    function PortaledForm() {
      return createPortal(
        <form aria-label="Promotion code">
          <input aria-label="Code" />
        </form>,
        document.body
      );
    }
    renderForm({ extra: <PortaledForm /> });

    expect(fireEvent.keyDown(screen.getByLabelText('Code'), { key: 'Enter' })).toBe(true);
  });

  it('leaves Enter alone in a text area', () => {
    renderForm();

    expect(fireEvent.keyDown(screen.getByLabelText('Notes'), { key: 'Enter' })).toBe(true);
  });

  it('does not generate while the form has an issue', () => {
    renderForm({ config: { info: { campaign_name: '' } } });

    expect(submitButton()).toBeDisabled();
    fireEvent.submit(screen.getByRole('form'));

    expect(generateScanConfigCampaign).not.toHaveBeenCalled();
  });

  it('clears the campaign instead of generating when one exists', () => {
    const { setCampaignId } = renderForm({ campaignId: 'campaign-0' });

    fireEvent.click(submitButton());

    expect(setCampaignId).toHaveBeenCalledWith('');
    expect(generateScanConfigCampaign).not.toHaveBeenCalled();
  });

  describe('with a block_info', () => {
    const nameField = () => screen.getByTestId('scan-config-campaign-info-name');
    const descriptionField = () => screen.getByTestId('scan-config-campaign-info-description');
    const dialogSubmit = () => screen.getByTestId('scan-config-campaign-info-submit');
    const fill = (name: string, description: string) => {
      fireEvent.change(nameField(), { target: { value: name } });
      fireEvent.change(descriptionField(), { target: { value: description } });
    };

    it('opens the dialog on Generate instead of generating, even with the info empty', () => {
      renderForm({ config: EMPTY_INFO, schema: INFO_SCHEMA });

      expect(submitButton()).not.toBeDisabled();
      fireEvent.click(submitButton());

      expect(screen.getByRole('dialog', { name: 'Name your campaign' })).toBeInTheDocument();
      expect(generateScanConfigCampaign).not.toHaveBeenCalled();
    });

    it('offers what the config holds, and generates once with it as named in the dialog', async () => {
      const { store, setCampaignId } = renderForm({
        config: { info: { campaign_name: 'old', campaign_description: null } } as Config,
        schema: INFO_SCHEMA,
      });

      fireEvent.click(submitButton());
      expect(nameField()).toHaveValue('old');
      fill('  New  ', ' What for ');
      fireEvent.click(dialogSubmit());

      await waitFor(() => expect(setCampaignId).toHaveBeenCalledWith('campaign-1'));
      const named = { info: { campaign_name: 'New', campaign_description: 'What for' } };
      expect(generateScanConfigCampaign).toHaveBeenCalledTimes(1);
      expect(generateScanConfigCampaign.mock.calls[0]?.[0]).toMatchObject({ config: named });
      expect(store.getSnapshot()).toMatchObject(named);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('keeps what was typed in the info block on Cancel, and does not generate', () => {
      const { store } = renderForm({ config: EMPTY_INFO, schema: INFO_SCHEMA });

      fireEvent.click(submitButton());
      fill('Half', '');
      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(store.getSnapshot()).toMatchObject({
        info: { campaign_name: 'Half', campaign_description: null },
      });
      expect(generateScanConfigCampaign).not.toHaveBeenCalled();
      expect(submitButton()).toHaveFocus();
    });

    it('does not generate on its own from the dialog being submitted', () => {
      renderForm({ config: EMPTY_INFO, schema: INFO_SCHEMA });

      fireEvent.click(submitButton());
      fireEvent.submit(screen.getByTestId('scan-config-campaign-info'));

      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(generateScanConfigCampaign).not.toHaveBeenCalled();
    });

    it('still holds Generate back for an error of the info block that is not an empty field', () => {
      renderForm({
        config: { info: { campaign_name: 'a name too long', campaign_description: 'x' } } as Config,
        schema: INFO_SCHEMA,
      });

      expect(submitButton()).toBeDisabled();
      fireEvent.submit(screen.getByRole('form'));

      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(generateScanConfigCampaign).not.toHaveBeenCalled();
    });
  });
});
