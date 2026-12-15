import { kebabCase } from 'es-toolkit/compat';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { config } from '@/config';
import { WorkflowActivityDictValue } from '@/constants';
import { DetailViewSectionsDict } from '@/entity-configuration/definitions/types';
import { getEntityByExtendedType } from '@/entity-configuration/domain/helpers';
import {
  ScanConfigCampaignOriginActionDict,
  ScanConfigModeSearchParam,
  ScanConfigOriginSearchParam,
  ScanConfigResultsTab,
  ScanConfigTabSearchParam,
} from '@/features/scan-config/helpers';
import { getWorkflow } from '@/ui/segments/workflows/config/helpers';
import { buildConfigureUrlForEntity } from '@/ui/segments/workflows/config/routes';

import type { TEntityTypeDict } from '@/api/entitycore/types';
import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { WorkspaceContext } from '@/types/common';
import type { TActivityValue } from '@/ui/segments/workflows/config/types';

/**
 * Campaign and simulation types the detail-view results route cannot open.
 *
 * Their results are not reachable from a single generated entity — an e-feature extraction, for
 * instance, registers one task result per config rather than one entity for the campaign.
 * Scan-config workflows are unaffected: {@link buildWorkflowActivityResultsHref} opens their own
 * editor on its results tab, which lists every task result of the campaign.
 */
export const NotAllowedResultsActionEntityTypes: TExtendedEntitiesTypeDict[] = [
  ExtendedEntitiesTypeDict.SmallMicrocircuitSimulation,
  ExtendedEntitiesTypeDict.SingleNeuronCircuitSimulation,
  ExtendedEntitiesTypeDict.PairedNeuronCircuitSimulation,
  ExtendedEntitiesTypeDict.MemodelCircuitSimulation,
  ExtendedEntitiesTypeDict.MicrocircuitSimulation,
  ExtendedEntitiesTypeDict.RegionCircuitSimulation,
  ExtendedEntitiesTypeDict.WholeBrainCircuitSimulation,
  ExtendedEntitiesTypeDict.CircuitExtractionCampaign,
  ExtendedEntitiesTypeDict.CircuitSimplificationCampaign,
  ExtendedEntitiesTypeDict.IonChannelModelSimulation,
  ExtendedEntitiesTypeDict.SkeletonizationCampaign,
  ExtendedEntitiesTypeDict.EFeatureExtractionCampaign,
];

/** minimal row shape shared by workflow activity tables (campaigns, task configs) */
export type TWorkflowActivityTableRow = {
  id: string;
  type: TEntityTypeDict;
  task_config_type?: string;
};

type TWorkflowActivityConfigureRequest = {
  activity: TActivityValue;
  targetType: TExtendedEntitiesTypeDict;
  entityId: string;
};

/**
 * maps an activities-table row to scan-config configure params via the workflow registry
 *
 * the editor loads the row's stored campaign form through {@link ScanConfigOriginSearchParam},
 * so only the workflow decides whether a row can be opened: every scan-config row can
 *
 * @returns the configure request, or `null` when the workflow is not scan-config
 */
export function resolveWorkflowActivityConfigureRequest(opts: {
  activity: TActivityValue;
  listEntityType: TExtendedEntitiesTypeDict;
  row: TWorkflowActivityTableRow;
}): TWorkflowActivityConfigureRequest | null {
  const { activity, listEntityType, row } = opts;
  const workflow = getWorkflow({ activity, targetType: listEntityType });

  if (!workflow?.isScanConfig) {
    return null;
  }

  return { activity, targetType: listEntityType, entityId: row.id };
}

/**
 * builds a scan-config configure URL for an activities-table row (configure or duplicate)
 *
 * sets {@link ScanConfigOriginSearchParam} to the row id so the editor loads the stored
 * campaign form. uses {@link buildConfigureUrlForEntity} with `skipSelectionPersist: true`
 * so no partial browse selection is written to `sessionStorage`,
 * form init skips session patching when `?origin=` is present
 *
 * @returns configure href, or `null` when the row is not a supported scan-config target
 */
function buildConfigureUrlForActivityRow(opts: {
  activity: TActivityValue;
  listEntityType: TExtendedEntitiesTypeDict;
  workspace: WorkspaceContext;
  row: TWorkflowActivityTableRow;
  query?: Record<string, string | undefined>;
}): string | null {
  const request = resolveWorkflowActivityConfigureRequest(opts);
  if (!request) {
    return null;
  }

  return buildConfigureUrlForEntity({
    ...request,
    workspace: opts.workspace,
    skipSelectionPersist: true,
    query: { ...opts.query, [ScanConfigOriginSearchParam]: opts.row.id },
  });
}

export function canDuplicateWorkflowActivityRow(opts: {
  activity: TActivityValue;
  listEntityType: TExtendedEntitiesTypeDict;
  row: TWorkflowActivityTableRow;
}): boolean {
  return resolveWorkflowActivityConfigureRequest(opts) !== null;
}

function buildDetailViewBasePath(
  workspace: WorkspaceContext,
  listEntityType: TExtendedEntitiesTypeDict,
  rowId: string
): string {
  return `${config.ROOT_ROUTE}/${workspace.virtualLabId}/${workspace.projectId}/workflows/view/${kebabCase(listEntityType)}/${rowId}`;
}

/** detail-view URL for the configuration tab (legacy non-scan-config entities) */
export function buildWorkflowActivityDetailConfigurationHref(opts: {
  workspace: WorkspaceContext;
  listEntityType: TExtendedEntitiesTypeDict;
  rowId: string;
}): string | null {
  const entity = getEntityByExtendedType({ type: opts.listEntityType });
  const base = buildDetailViewBasePath(opts.workspace, opts.listEntityType, opts.rowId);

  if (entity?.detailViewSections?.includes(DetailViewSectionsDict.Configuration)) {
    return `${base}/configuration`;
  }

  if (entity?.detailViewSections?.includes(DetailViewSectionsDict.Overview)) {
    return `${base}/overview`;
  }

  return base;
}

/** detail-view URL for results or related artifacts */
export function buildWorkflowActivityDetailResultsHref(opts: {
  workspace: WorkspaceContext;
  listEntityType: TExtendedEntitiesTypeDict;
  rowId: string;
}): string | null {
  const entity = getEntityByExtendedType({ type: opts.listEntityType });
  const base = buildDetailViewBasePath(opts.workspace, opts.listEntityType, opts.rowId);

  if (entity?.detailViewSections?.includes(DetailViewSectionsDict.Results)) {
    return `${base}/${DetailViewSectionsDict.Results}`;
  }

  if (entity?.detailViewSections?.includes(DetailViewSectionsDict.RelatedArtifacts)) {
    return `${base}/${DetailViewSectionsDict.RelatedArtifacts}`;
  }

  return base;
}

/**
 * results URL for an activities-table row
 *
 * A scan-config campaign opens its own editor — the same URL "View configuration" uses, with
 * {@link ScanConfigTabSearchParam} set to the activity's results tab. That tab reads the campaign's
 * task results directly, so it works for the campaigns {@link NotAllowedResultsActionEntityTypes}
 * rules out. Everything else falls back to the detail-view results route.
 *
 * @returns results href, or `null` when the row has no results view
 */
export function buildWorkflowActivityResultsHref(opts: {
  activity: TActivityValue;
  listEntityType: TExtendedEntitiesTypeDict;
  workspace: WorkspaceContext;
  row: TWorkflowActivityTableRow;
  query?: Record<string, string | undefined>;
}): string | null {
  const workflow = getWorkflow({
    activity: opts.activity,
    targetType: opts.listEntityType,
  });
  const scanConfigActivity = workflow?.scanConfig?.definition.activity;

  if (scanConfigActivity) {
    const href = buildConfigureUrlForActivityRow({
      ...opts,
      query: {
        ...opts.query,
        [ScanConfigTabSearchParam]: (
          workflow?.scanConfig?.definition.editor?.resultsTab ??
          ScanConfigResultsTab[scanConfigActivity]
        ).id,
      },
    });

    if (href) {
      return href;
    }
  }

  // a build row's own detail view is the model it produced, not a results listing
  if (
    opts.activity === WorkflowActivityDictValue.build ||
    NotAllowedResultsActionEntityTypes.includes(opts.listEntityType)
  ) {
    return null;
  }

  return buildWorkflowActivityDetailResultsHref({
    workspace: opts.workspace,
    listEntityType: opts.listEntityType,
    rowId: opts.row.id,
  });
}

/** prefer registry-based configure URL; fall back to detail-view configuration tab */
export function buildWorkflowActivityConfigurationHref(opts: {
  activity: TActivityValue;
  listEntityType: TExtendedEntitiesTypeDict;
  workspace: WorkspaceContext;
  row: TWorkflowActivityTableRow;
  query?: Record<string, string | undefined>;
}): string | null {
  return (
    buildConfigureUrlForActivityRow(opts) ??
    buildWorkflowActivityDetailConfigurationHref({
      workspace: opts.workspace,
      listEntityType: opts.listEntityType,
      rowId: opts.row.id,
    })
  );
}

/**
 * builds the href for duplicating a workflow activity row into a new configure session
 *
 * scan-config campaigns delegate to {@link buildConfigureUrlForActivityRow} (origin +
 * empty session slot).
 *
 * @returns duplicate configure href, or `null` when duplication is not supported for the row
 */
export function buildWorkflowActivityDuplicateHref(opts: {
  activity: TActivityValue;
  listEntityType: TExtendedEntitiesTypeDict;
  workspace: WorkspaceContext;
  row: TWorkflowActivityTableRow;
  query?: Record<string, string | undefined>;
}): string | null {
  // flag the duplicate flow so the editor opens editable instead of the read-only view.
  return buildConfigureUrlForActivityRow({
    ...opts,
    query: {
      ...opts.query,
      [ScanConfigModeSearchParam]: ScanConfigCampaignOriginActionDict.Duplicate,
    },
  });
}
