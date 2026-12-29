import { kebabCase } from 'es-toolkit/compat';
import Link from 'next/link';

import { type EntityCoreObjectTypes, EntityTypeDict } from '@/api/entitycore/types';
import { CircuitScaleDictionary, type ICircuit } from '@/api/entitycore/types/entities/circuit';
import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { config } from '@/config';
import { type TWorkspaceSection, WorkflowActivityDictValue, WorkspaceSection } from '@/constants';
import {
  getWorkflowBlockReason,
  type TWorkflowEligibilityCarrier,
} from '@/entity-configuration/domain/workflow-eligibility';
import { resolveSimulateConfigureSegment } from '@/features/scan-config/workflow/resolve-configure-segment';
import { createWorkflowSessionId } from '@/features/scan-config/workflow/session';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { Button } from '@/ui/molecules/button';
import { HoverPrefetchLink } from '@/ui/molecules/hover-prefetch-link';
import { WORKFLOW_SESSION_ID_SEARCH_PARAM } from '@/ui/segments/workflows/config';
import { WorkflowUseModelButton } from '@/ui/segments/workflows/elements/use-model-button';
import {
  WORKFLOW_BLOCKED_ACTION_CLASS,
  WorkflowBlockedActionTooltip,
} from '@/ui/segments/workflows/elements/workflow-blocked-action-tooltip';
import {
  PanelQueryParam,
  WorkflowSimulatePanels,
} from '@/ui/segments/workflows/simulate/single-neuron/shared/constant';
import { cn } from '@/utils/css-class';

import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { TActivityValue } from '@/ui/segments/workflows/config/types';

function activityFromSection(section: TWorkspaceSection): TActivityValue | null {
  if (section === WorkspaceSection.SimulateWorkflow) {
    return WorkflowActivityDictValue.simulate;
  }
  if (section === WorkspaceSection.ExtractWorkflow) {
    return WorkflowActivityDictValue.extract;
  }
  if (section === WorkspaceSection.ProcessWorkflow) {
    return WorkflowActivityDictValue.process;
  }
  return null;
}

export function WorkflowActions<T extends EntityCoreObjectTypes>({
  section,
  record,
  dataType,
  hideUseModelAction,
  openDetailsInNewTab,
  workflowTargetType,
}: {
  section: TWorkspaceSection;
  record: T;
  dataType?: TExtendedEntitiesTypeDict;
  hideUseModelAction?: boolean;
  openDetailsInNewTab?: boolean;
  workflowTargetType?: TExtendedEntitiesTypeDict;
}) {
  const { virtualLabId, projectId } = useWorkspace();
  const activity = activityFromSection(section);

  let detailUrl = `${config.ROOT_ROUTE}/${virtualLabId}/${projectId}/data/view/${kebabCase(record.type)}/${record.id}`;

  if (
    record.type === EntityTypeDict.Circuit &&
    (record as ICircuit).scale === CircuitScaleDictionary.Single
  ) {
    detailUrl = `${config.ROOT_ROUTE}/${virtualLabId}/${projectId}/data/view/${kebabCase(ExtendedEntitiesTypeDict.SingleNeuronCircuit)}/${record.id}`;
  }

  const configureSegment = resolveSimulateConfigureSegment({
    section,
    recordType: record.type,
    dataType,
  });

  const useModelQuery = {
    [PanelQueryParam]: WorkflowSimulatePanels.Configuration,
  };
  const useModelBlockReason = getWorkflowBlockReason(
    record as TWorkflowEligibilityCarrier,
    activity
  );
  const useModelClassName =
    'hover:bg-primary-7/40 h-12 border border-white/16 px-10 font-bold shadow-[8px_8px_20px_0px_#0000005C,-12px_-8px_32px_0px_#FFFFFF1F]';

  return (
    <div className="sticky bottom-0 mt-auto flex items-center justify-center gap-2 self-end p-4">
      <Button
        rounded
        asChild
        data-testid="mini-detail-view-details"
        title="Go to details page"
        variant="default"
        className="hover:bg-primary-7/40 h-12 border border-white/16 px-10 font-bold shadow-[8px_8px_20px_0px_#0000005C,-12px_-8px_32px_0px_#FFFFFF1F]"
      >
        <HoverPrefetchLink
          href={`${detailUrl}/overview`}
          target={openDetailsInNewTab ? '_blank' : undefined}
        >
          View details
        </HoverPrefetchLink>
      </Button>
      {!hideUseModelAction &&
        (workflowTargetType && activity ? (
          <WorkflowUseModelButton
            variant="default"
            activity={activity}
            targetType={workflowTargetType}
            entityId={record.id}
            entityType={dataType ?? (record.type as TExtendedEntitiesTypeDict)}
            entity={record as TWorkflowEligibilityCarrier}
            query={useModelQuery}
            rounded
            title="Start simulation"
            className={useModelClassName}
          >
            Use model
          </WorkflowUseModelButton>
        ) : (
          <WorkflowBlockedActionTooltip reason={useModelBlockReason} side="top" align="end">
            <Button
              rounded
              data-testid="workflow-use-model"
              asChild={!useModelBlockReason}
              title={useModelBlockReason ? undefined : 'Start simulation'}
              variant="default"
              disabled={Boolean(useModelBlockReason)}
              className={
                useModelBlockReason
                  ? cn('h-12 px-10 font-bold', WORKFLOW_BLOCKED_ACTION_CLASS)
                  : useModelClassName
              }
            >
              {useModelBlockReason ? (
                'Use model'
              ) : (
                <Link
                  href={{
                    pathname: `${config.ROOT_ROUTE}/${virtualLabId}/${projectId}/workflows/${section}/configure/${configureSegment}/${record.id}`,
                    query: {
                      [WORKFLOW_SESSION_ID_SEARCH_PARAM]: createWorkflowSessionId(),
                      ...useModelQuery,
                    },
                  }}
                >
                  Use model
                </Link>
              )}
            </Button>
          </WorkflowBlockedActionTooltip>
        ))}
    </div>
  );
}
