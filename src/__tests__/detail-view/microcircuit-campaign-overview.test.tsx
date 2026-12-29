import { describe, expect, it, vi } from 'vitest';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { AssetLabel } from '@/api/entitycore/types/shared/global';
import Overview from '@/ui/segments/detail-view/overview';

import { seed } from '../entity-configuration/fake-entitycore';

import type { ComponentProps } from 'react';

vi.mock('@/api/entitycore/utils', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  entityCoreApi: async () =>
    (await import('../entity-configuration/fake-entitycore')).fakeEntityCoreApi,
}));
vi.mock('@/features/scan-config', () => ({ ScanConfiguration: () => null }));

const CONFIG_FILE = { id: 'file', label: AssetLabel.campaign_generation_config };
const form = { type: 'CircuitSimulationScanConfig' };

async function openCampaign(assets: object[], isWorkflow: boolean) {
  const campaign = { id: 'campaign', entity_id: 'model', assets };
  seed(
    {
      'simulation-campaign': [campaign],
      simulation: [{ id: 'sim', simulation_campaign_id: 'campaign', entity_id: 'model' }],
      circuit: [{ id: 'model' }],
    },
    { file: { form } }
  );
  const page = await Overview({
    entity: campaign as unknown as ComponentProps<typeof Overview>['entity'],
    extendedType: ExtendedEntitiesTypeDict.MicrocircuitSimulation,
    context: { virtualLabId: 'lab', projectId: 'project' },
    isWorkflow,
  });
  return page.props;
}

describe('the page of a microcircuit campaign', () => {
  it.each([true, false])('opens read-only without a config file (workflow: %s)', async (flow) => {
    expect(await openCampaign([], flow)).toMatchObject({
      origin: 'campaign',
      initialConfig: undefined,
      readOnly: true,
    });
  });

  it('opens its config for editing from the workflows', async () => {
    expect(await openCampaign([CONFIG_FILE], true)).toMatchObject({
      initialConfig: form,
      readOnly: false,
    });
  });
});
