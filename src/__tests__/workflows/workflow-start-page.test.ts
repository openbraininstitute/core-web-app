import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { WorkflowActivityDictValue } from '@/constants';
import { fetchObiOneJsonSchema } from '@/features/scan-config/components/hooks/schema';
import { ScanConfigUIElementDict } from '@/features/scan-config/types';
import {
  readWorkflowSessionSelection,
  WorkflowSessionSelectionMode,
} from '@/features/scan-config/workflow/workflow-session-selection';
import {
  getActivity,
  getWorkflow,
  inferWorkflowStartingPageRemoteSchemaBased,
  resolveWorkflowBreadcrumb,
} from '@/ui/segments/workflows/config/helpers';
import {
  buildScanConfigConfigureHref,
  buildWorkflowCrumbs,
  buildWorkflowStartingPageUrl,
} from '@/ui/segments/workflows/config/routes';
import { WorkflowBreadcrumbPhaseDict } from '@/ui/segments/workflows/config/types';

import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { ConfigSchema } from '@/features/scan-config/types';
import type { IWorkflowDescriptor, TActivityValue } from '@/ui/segments/workflows/config/types';

vi.mock('@/features/scan-config/components/hooks/schema', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  fetchObiOneJsonSchema: vi.fn(),
}));

const { build, simulate } = WorkflowActivityDictValue;
const workspace = { virtualLabId: 'lab', projectId: 'project' };
const SESSION = 'wf_[\\w-]+';

const schemaWith = (properties: object) =>
  ({
    properties: { initialize: { ui_element: ScanConfigUIElementDict.BlockSingle, properties } },
  }) as unknown as ConfigSchema;
const PICKS_AN_ENTITY = schemaWith({
  circuit: { ui_element: ScanConfigUIElementDict.ModelIdentifier },
});
const PICKS_NOTHING = schemaWith({});

async function startUrl(activity: TActivityValue, targetType: TExtendedEntitiesTypeDict) {
  const { stage, workflow, schemaSelection } = await inferWorkflowStartingPageRemoteSchemaBased({
    activity,
    targetType,
  });
  return buildWorkflowStartingPageUrl({
    activity,
    targetType,
    workspace,
    stage,
    workflow,
    schemaSelection,
  });
}

function descriptor(activity: TActivityValue, targetType: TExtendedEntitiesTypeDict) {
  const workflow = getWorkflow({ activity, targetType });
  if (!workflow) throw new Error(`no ${activity} workflow for ${targetType}`);
  return workflow;
}

beforeEach(() => {
  vi.mocked(fetchObiOneJsonSchema).mockReset().mockResolvedValue(PICKS_AN_ENTITY);
});

describe('the first page of a workflow', () => {
  it('is the entity list when the schema asks for an entity', async () => {
    expect(await startUrl(build, ExtendedEntitiesTypeDict.BuildSynaptomeCampaign)).toMatch(
      /\/lab\/project\/workflows\/build\/new\/build-synaptome-campaign$/
    );
  });

  it('is the editor, on a new session, when the schema asks for none', async () => {
    vi.mocked(fetchObiOneJsonSchema).mockResolvedValue(PICKS_NOTHING);

    expect(await startUrl(build, ExtendedEntitiesTypeDict.BuildSynaptomeCampaign)).toMatch(
      new RegExp(`/workflows/build/configure/build-synaptome-campaign/${SESSION}$`)
    );
  });

  it('is the entity list, without reading a schema, for the legacy simulations', async () => {
    expect(await startUrl(simulate, ExtendedEntitiesTypeDict.SingleNeuronSimulation)).toMatch(
      /\/workflows\/simulate\/new\/single-neuron-simulation$/
    );
    expect(fetchObiOneJsonSchema).not.toHaveBeenCalled();
  });

  it('is the hand-written page, with its session in the query, for the legacy synaptome', async () => {
    expect(await startUrl(build, ExtendedEntitiesTypeDict.SingleNeuronSynaptome)).toMatch(
      new RegExp(`/workflows/build/configure/single-neuron-synaptome\\?[\\w-]+=${SESSION}$`)
    );
  });

  it('does not hide a schema that failed to load', async () => {
    vi.mocked(fetchObiOneJsonSchema).mockRejectedValue(new Error('ObiOne is down'));

    await expect(startUrl(build, ExtendedEntitiesTypeDict.BuildSynaptomeCampaign)).rejects.toThrow(
      'ObiOne is down'
    );
  });
});

describe('buildScanConfigConfigureHref', () => {
  const targetType = ExtendedEntitiesTypeDict.BuildSynaptomeCampaign;
  const selection = {
    mode: WorkflowSessionSelectionMode.Single,
    item: { type: ExtendedEntitiesTypeDict.Memodel, id: 'memodel' },
  };
  const sessionOf = (href: string) => href.split('/').at(-1)?.split('?')[0] ?? '';

  it('stores the picked entities under the session id of the URL', () => {
    const href = buildScanConfigConfigureHref({
      activity: build,
      targetType,
      workspace,
      selection,
    });

    expect(readWorkflowSessionSelection(sessionOf(href))).toEqual(selection);
  });

  it('keeps a session id it is given', () => {
    const href = buildScanConfigConfigureHref({
      activity: build,
      targetType,
      workspace,
      sessionId: 'wf_mine',
      query: { origin: 'campaign', empty: '' },
    });

    expect(href).toMatch(/\/wf_mine\?origin=campaign$/);
  });

  it('stores nothing for a standalone editor', () => {
    const href = buildScanConfigConfigureHref({
      activity: build,
      targetType,
      workspace,
      standalone: true,
    });

    expect(readWorkflowSessionSelection(sessionOf(href))).toBeNull();
  });
});

describe('resolveWorkflowBreadcrumb', () => {
  const { Prerequisite, Selection } = WorkflowBreadcrumbPhaseDict;
  const em = descriptor(build, ExtendedEntitiesTypeDict.EmSynapseMappingCampaign);
  const titles = (
    workflow: IWorkflowDescriptor,
    phase: typeof Prerequisite | typeof Selection,
    activeEntityType: TExtendedEntitiesTypeDict | null
  ) =>
    resolveWorkflowBreadcrumb({ workflow, activity: build, phase, activeEntityType }).trail.map(
      ({ node, isCurrent }) => [node, isCurrent]
    );
  const DATASET = 'Select electron microscopy dense reconstruction dataset';

  it('shows only the steps up to the current one', () => {
    expect(titles(em, Prerequisite, null)).toEqual([[DATASET, true]]);
  });

  it('keeps the finished dataset step for a type that needs a dataset', () => {
    expect(titles(em, Selection, ExtendedEntitiesTypeDict.Memodel)).toEqual([
      [DATASET, false],
      ['Select entities', true],
    ]);
  });

  it('leaves the dataset step out for a type that does not', () => {
    expect(titles(em, Selection, ExtendedEntitiesTypeDict.Circuit)).toEqual([
      ['Select entities', true],
    ]);
  });

  it('is empty for a workflow without a breadcrumb', () => {
    const workflow = { ...em, breadcrumb: undefined };

    expect(
      resolveWorkflowBreadcrumb({
        workflow,
        activity: build,
        phase: Selection,
        activeEntityType: null,
      })
    ).toEqual({ root: null, trail: [] });
  });
});

describe('buildWorkflowCrumbs', () => {
  it('links the activity and the workflow back to the workflows page', () => {
    const crumbs = buildWorkflowCrumbs({
      activity: getActivity(build),
      workflow: descriptor(build, ExtendedEntitiesTypeDict.BuildSynaptomeCampaign),
      workspace,
    });

    expect(crumbs.map(({ label, href }) => [label, href?.split('/workflows')[1]])).toEqual([
      ['Build', '?activity=build'],
      ['Synaptome', '?activity=build&type=build_synaptome_campaign'],
    ]);
  });

  it('names the entity type when no workflow matched', () => {
    const crumbs = buildWorkflowCrumbs({
      activity: null,
      workflow: null,
      workspace,
      fallbackType: ExtendedEntitiesTypeDict.Emodel,
    });

    expect(crumbs.map(({ label }) => label)).toEqual(['E-model']);
  });
});
