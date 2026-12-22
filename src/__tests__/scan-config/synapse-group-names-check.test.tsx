import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const downloadAsset = vi.hoisted(() => vi.fn());

vi.mock('@/api/entitycore/queries/assets', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/api/entitycore/queries/assets')>()),
  downloadAsset,
}));
vi.mock('@/ui/hooks/use-workspace', () => ({
  useWorkspace: () => ({ virtualLabId: 'lab', projectId: 'project' }),
}));

import { EntityTypeDict } from '@/api/entitycore/types';
import { AssetLabel } from '@/api/entitycore/types/shared/global';
import {
  SynapseGroupNamesCheck,
  SynapseGroupNamesResult,
  WithReservedSynapseGroupNames,
} from '@/features/scan-config/components/synapse-group-names';
import { createScanConfigStore } from '@/features/scan-config/store';
import {
  ScanConfigErrorsProvider,
  ScanConfigStoreProvider,
  useHasIssues,
} from '@/features/scan-config/use-config-store';
import { messages } from '@/i18n/en/synaptome';

import type {
  Config,
  ConfigSchema,
  TIsEntryNameTaken,
  TSupportedEntitiesForScanConfiguration,
} from '@/features/scan-config/types';

const circuitConfig = {
  networks: {
    nodes: [
      { nodes_file: 'nodes.h5', populations: { neuron: { type: 'biophysical' } } },
      { nodes_file: 'sources.h5', populations: { Synapse_group_0_sources: { type: 'virtual' } } },
    ],
    edges: [],
  },
};

const memodel = {
  id: 'memodel',
  type: EntityTypeDict.Memodel,
} as unknown as TSupportedEntitiesForScanConfiguration;

function synaptome(assets = [{ id: 'asset', label: AssetLabel.sonata_circuit }]) {
  return {
    id: 'synaptome',
    type: EntityTypeDict.Circuit,
    assets,
  } as unknown as TSupportedEntitiesForScanConfiguration;
}

const respondWith = (config: unknown) => ({ json: async () => config });

function GenerateProbe() {
  return (
    <button type="submit" disabled={useHasIssues('')}>
      Generate
    </button>
  );
}

function renderCheck(entity: TSupportedEntitiesForScanConfiguration, groups: string[]) {
  const store = createScanConfigStore({
    synapse_groups: Object.fromEntries(groups.map((group) => [group, {}])),
  } as Config);
  const reserved: { isTaken?: TIsEntryNameTaken } = {};
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ScanConfigStoreProvider store={store}>
        <ScanConfigErrorsProvider schema={{ type: 'object' } as unknown as ConfigSchema}>
          <SynapseGroupNamesCheck entity={entity} />
          <SynapseGroupNamesResult entity={entity} />
          <WithReservedSynapseGroupNames entity={entity}>
            {(isTaken) => {
              reserved.isTaken = isTaken;
              return null;
            }}
          </WithReservedSynapseGroupNames>
          <GenerateProbe />
        </ScanConfigErrorsProvider>
      </ScanConfigStoreProvider>
    </QueryClientProvider>
  );
  return reserved;
}

const generate = () => screen.getByRole('button', { name: 'Generate' }) as HTMLButtonElement;

describe('synapse group names check', () => {
  beforeEach(() => {
    downloadAsset.mockReset();
  });

  it('blocks Generate while the populations of the synaptome load, then lets it through', async () => {
    let finish: (response: unknown) => void = () => {};
    downloadAsset.mockReturnValue(new Promise((resolve) => (finish = resolve)));
    renderCheck(synaptome(), ['Synapse group 1']);

    expect(screen.getByText(messages.SynapseGroupNamesChecking)).toBeDefined();
    expect(generate().disabled).toBe(true);

    finish(respondWith(circuitConfig));

    await waitFor(() => expect(generate().disabled).toBe(false));
    expect(screen.queryByText(messages.SynapseGroupNamesChecking)).toBeNull();
  });

  it('keeps Generate blocked when the circuit config fails to load, until a retry works', async () => {
    downloadAsset.mockRejectedValueOnce(new Error('offline'));
    renderCheck(synaptome(), ['Synapse group 0']);

    const retry = await screen.findByRole('button', { name: messages.SynapseGroupNamesRetry });
    expect(screen.getByText(messages.SynapseGroupNamesCheckFailed)).toBeDefined();
    expect(generate().disabled).toBe(true);

    downloadAsset.mockResolvedValue(respondWith(circuitConfig));
    fireEvent.click(retry);

    const clash = messages.SynapseGroupPopulationExists.replace('$$', 'Synapse group 0');
    expect(await screen.findByText(clash)).toBeDefined();
    expect(screen.queryByText(messages.SynapseGroupNamesCheckFailed)).toBeNull();
    expect(generate().disabled).toBe(true);
  });

  it('blocks Generate, with nothing to retry, for a synaptome without a circuit asset', () => {
    renderCheck(synaptome([]), ['Synapse group 1']);

    expect(screen.getByText(messages.SynapseGroupNamesCheckFailed)).toBeDefined();
    expect(screen.queryByRole('button', { name: messages.SynapseGroupNamesRetry })).toBeNull();
    expect(generate().disabled).toBe(true);
  });

  it('does not block an ME-model, and still skips the names its groups take', () => {
    const reserved = renderCheck(memodel, ['Synapse_group_1']);

    expect(generate().disabled).toBe(false);
    expect(downloadAsset).not.toHaveBeenCalled();
    expect(reserved.isTaken?.('Synapse group 1')).toBe(true);
    expect(reserved.isTaken?.('Synapse group 2')).toBe(false);
  });

  it('skips the names of the synaptome and of the other groups', async () => {
    downloadAsset.mockResolvedValue(respondWith(circuitConfig));
    const reserved = renderCheck(synaptome(), ['Synapse_group_1']);

    await waitFor(() => expect(generate().disabled).toBe(false));
    expect(['0', '1', '2'].map((n) => reserved.isTaken?.(`Synapse group ${n}`))).toEqual([
      true,
      true,
      false,
    ]);
  });
});
