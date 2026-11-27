import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { AssetLabel } from '@/api/entitycore/types/shared/global';
import { ViewVariant } from '@/constants';
import Configuration from '@/ui/segments/detail-view/configuration';

import type { TRetrieveEntityOutput } from '@/entity-configuration/domain/requests';

const mocks = vi.hoisted(() => ({
  resolveGeneratingWorkflow: vi.fn(),
  downloadAsset: vi.fn(),
}));

vi.mock('@/entity-configuration/domain/resolve-generating-workflow', () => ({
  resolveGeneratingWorkflow: mocks.resolveGeneratingWorkflow,
}));
vi.mock('@/api/entitycore/queries/assets', () => ({
  downloadAsset: mocks.downloadAsset,
}));
vi.mock('@/ui/segments/workflows/elements/workflow-activity-actions', () => ({
  buildWorkflowActivityConfigurationHref: () => '/workflows/config',
  buildWorkflowActivityResultsHref: () => '/workflows/output',
}));
vi.mock('@/features/scan-config/view/workflow-config-view', () => ({
  WorkflowConfigView: () => <div data-testid="workflow-config-view" />,
}));
vi.mock('@/ui/segments/detail-view/json-view', () => ({
  JsonView: () => <div data-testid="json-view" />,
}));
vi.mock('@/ui/segments/detail-view/variant-styles', () => ({
  detailViewVariantFromGroup: () => ViewVariant.Light,
}));
vi.mock('@/components/simulate/SimulationDetails/configuration-tab', () => ({
  default: () => null,
}));
vi.mock('@/features/entities/single-neuron-synaptome/detail-view/configuration', () => ({
  default: () => null,
}));
vi.mock(
  '@/features/entities/single-neuron-synaptome/detail-view/elements/list-synapses-configuration',
  () => ({ default: () => null })
);

const context = { virtualLabId: 'vlab', projectId: 'proj' };
const entity = { id: 'emodel-1' } as TRetrieveEntityOutput;
const taskConfigAsset = { id: 'asset-1', label: AssetLabel.task_config };

function workflow({ assets = [taskConfigAsset], scanConfig = undefined as unknown } = {}) {
  return {
    workflowActivity: 'build',
    workflow: { targetType: 'emodel_optimization_campaign', scanConfig },
    campaign: { id: 'campaign-1' },
    coordinateConfig: { id: 'config-1', assets },
  };
}

async function renderTab() {
  render(await Configuration({ entity, extendedType: ExtendedEntitiesTypeDict.Emodel, context }));
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('Configuration tab of a model made by a workflow', () => {
  it('says so when no workflow made the model', async () => {
    mocks.resolveGeneratingWorkflow.mockResolvedValue(null);
    await renderTab();
    expect(screen.getByText('No configuration found for this e-model.')).toBeInTheDocument();
  });

  it('tells a failed workflow lookup apart from an untraceable model', async () => {
    mocks.resolveGeneratingWorkflow.mockRejectedValue(new Error('403'));
    await renderTab();
    expect(
      screen.getByText("Couldn't load the configuration of this e-model.")
    ).toBeInTheDocument();
  });

  it('keeps the page and the links when the config download fails', async () => {
    mocks.resolveGeneratingWorkflow.mockResolvedValue(workflow());
    mocks.downloadAsset.mockRejectedValue(new Error('500'));
    await renderTab();
    expect(
      screen.getByText("Couldn't load the configuration file of this e-model.")
    ).toBeInTheDocument();
    expect(screen.getByTestId('workflow-link-config')).toHaveAttribute('href', '/workflows/config');
    expect(screen.getByTestId('workflow-link-output')).toHaveAttribute('href', '/workflows/output');
  });

  it('says the config file is missing when the task config has none', async () => {
    mocks.resolveGeneratingWorkflow.mockResolvedValue(workflow({ assets: [] }));
    await renderTab();
    expect(
      screen.getByText('The configuration file of this e-model is missing.')
    ).toBeInTheDocument();
    expect(mocks.downloadAsset).not.toHaveBeenCalled();
  });

  it('keeps the page when the task config has two config files', async () => {
    mocks.resolveGeneratingWorkflow.mockResolvedValue(
      workflow({ assets: [taskConfigAsset, { ...taskConfigAsset, id: 'asset-2' }] })
    );
    await renderTab();
    expect(
      screen.getByText("Couldn't load the configuration file of this e-model.")
    ).toBeInTheDocument();
  });

  it('shows the saved JSON with the links when the workflow has no form', async () => {
    mocks.resolveGeneratingWorkflow.mockResolvedValue(workflow());
    mocks.downloadAsset.mockResolvedValue({ json: async () => ({ type: 'config' }) });
    await renderTab();
    expect(screen.getByTestId('json-view')).toBeInTheDocument();
    expect(screen.getByTestId('workflow-links')).toBeInTheDocument();
  });
});
