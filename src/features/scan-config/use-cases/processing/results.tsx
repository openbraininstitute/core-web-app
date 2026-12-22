'use client';

import { useMemo } from 'react';

import { EntityTypeDict } from '@/api/entitycore/types';
import { ActivityStatus } from '@/api/entitycore/types/entities/task-activity';
import { AssetLabel } from '@/api/entitycore/types/shared/global';
import { ObiOneTaskTypeDict } from '@/api/one/types/task';
import { ViewVariant, WorkspaceSection } from '@/constants';
import { useCostConfirmation } from '@/features/scan-config/components/cost-confirmation-modal';
import { FileViewer } from '@/features/scan-config/components/file-viewer';
import { ResultsLayout } from '@/features/scan-config/components/shared/results-layout';
import { TaskConfigSelectionList } from '@/features/scan-config/components/shared/task-config-selection-list';
import { TaskLaunchButton } from '@/features/scan-config/components/shared/task-launch-button';
import { useTaskTabState } from '@/features/scan-config/components/shared/use-task-tab-state';
import { scanConfigMessages } from '@/features/scan-config/helpers';
import {
  ActivityCustomFileRenderer,
  ScanConfigActivity,
  type TActivityCustomFile,
  type TEntityMiniDetailFile,
  type TProcessingCampaignMeta,
} from '@/features/scan-config/types';
import { InOutFiles } from '@/features/scan-config/use-cases/processing/in-out-files';
import { InputMeshPanes } from '@/features/skeletonized-morphology-viewer/components/input-mesh-panes';
import { SpinyMorphologyPanes } from '@/features/skeletonized-morphology-viewer/components/spiny-morphology-panes';
import { TaskConfigurationViewer, TaskLogsViewer } from '@/features/task-logs-stream';
import { isTerminalActivityStatus } from '@/features/task-runner';
import { useTaskLaunchMutation } from '@/features/task-runner/hooks/mutations';
import { useTaskRunner } from '@/features/task-runner/hooks/queries';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { PillSelect } from '@/ui/molecules/select/pill-select';
import { MiniDetailViewRenderer } from '@/ui/segments/mini-detail-view';

import type { ReactNode } from 'react';
import type { EntityCoreObjectTypes } from '@/api/entitycore/types';
import type { ICellMorphology } from '@/api/entitycore/types/entities/cell-morphology';
import type { ITaskActivity } from '@/api/entitycore/types/entities/task-activity';
import type { ITaskConfig } from '@/api/entitycore/types/entities/task-config';
import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { TScanConfigCampaignOriginActionDict } from '@/features/scan-config/helpers';
import type {
  TScanConfigWorkflowI18n,
  TWorkflowTaskTypeBindings,
} from '@/features/scan-config/workflow/types';

const spinesAsset = (morphology: ICellMorphology) =>
  morphology.assets?.find((asset) => asset.label === AssetLabel.morphology_with_spines);

const hasSpines = (morphology: ICellMorphology) => spinesAsset(morphology) !== undefined;

const hasSidePanel = (file: TActivityCustomFile | undefined) =>
  file?.renderer === ActivityCustomFileRenderer.MiniDetailView &&
  hasSpines(file.entity as ICellMorphology);

/** A skeletonized morphology's arbors and statistics where it has spines, else its card under its EM mesh. */
function MorphologyResult({
  morphology,
  dataType,
  meshId,
}: {
  morphology: ICellMorphology;
  dataType: TExtendedEntitiesTypeDict;
  meshId: string | null;
}) {
  const card = (
    <MiniDetailViewRenderer
      section={WorkspaceSection.Data}
      record={morphology}
      dataType={dataType}
      theme={ViewVariant.Light}
      enableAnimation={false}
    />
  );
  if (!hasSpines(morphology))
    return <InputMeshPanes key={meshId} meshId={meshId} entityCard={card} />;
  return (
    <SpinyMorphologyPanes
      key={morphology.id}
      morphologyId={morphology.id}
      sourceBytes={spinesAsset(morphology)?.size ?? null}
      meshId={meshId}
      entityCard={card}
    />
  );
}

/** A generated entity's card; a skeletonized morphology, given its run's EM mesh, in its own views. */
function GeneratedEntity({
  file,
  meshId,
}: {
  file: TEntityMiniDetailFile;
  meshId?: string | null;
}) {
  if (meshId !== undefined && file.dataType === EntityTypeDict.CellMorphology)
    return (
      <MorphologyResult
        morphology={file.entity as ICellMorphology}
        dataType={file.dataType}
        meshId={meshId}
      />
    );
  return (
    <MiniDetailViewRenderer
      section={WorkspaceSection.Data}
      record={file.entity as EntityCoreObjectTypes}
      dataType={file.dataType}
      theme={ViewVariant.Light}
      enableAnimation={false}
    />
  );
}

/** The EM mesh a run skeletonizes: its config's mesh input, else its first. */
function inputMeshId(config: ITaskConfig<TProcessingCampaignMeta> | null): string | null {
  const inputs = config?.inputs ?? [];
  return (
    (inputs.find((input) => input.type === EntityTypeDict.EMCellMesh) ?? inputs[0])?.id ?? null
  );
}

/** The EM mesh of the run that made the morphology on show, else of the active run. */
function shownMeshId(
  configs: ITaskConfig<TProcessingCampaignMeta>[],
  executionByConfigId: Map<string, ITaskActivity | null>,
  morphologyId: string | undefined,
  active: ITaskConfig<TProcessingCampaignMeta> | null
): string | null {
  const made = configs.find((c) =>
    executionByConfigId.get(c.id)?.generated?.some((g) => g.id === morphologyId)
  );
  return inputMeshId(made ?? active);
}

/** With the side panel up the list is out of view: the bar over it picks among the finished runs, where there are two. */
function FinishedRunPicker({
  configs,
  executionByConfigId,
  activeId,
  onChange,
}: {
  configs: ITaskConfig<TProcessingCampaignMeta>[];
  executionByConfigId: Map<string, ITaskActivity | null>;
  activeId: string;
  onChange(config: ITaskConfig<TProcessingCampaignMeta>): void;
}) {
  const finished = configs.filter(
    (c) => executionByConfigId.get(c.id)?.status === ActivityStatus.DONE
  );
  if (finished.length < 2 || !finished.some((c) => c.id === activeId)) return null;
  return (
    <PillSelect
      label="Skeletonization"
      value={activeId}
      options={finished.map((c) => ({ value: c.id, label: c.name }))}
      onChange={(id) => {
        const next = configs.find((c) => c.id === id);
        if (next) onChange(next);
      }}
    />
  );
}

type TSkeletonizationViews = {
  sidePanelBar?: ReactNode;
  hasSidePanel?: boolean;
  meshId?: string | null;
};

const NO_SKELETONIZATION_VIEWS: TSkeletonizationViews = {};

/** What a skeletonization adds to the results: the side panel, its run picker, and the EM mesh shown. */
function skeletonizationViews({
  configs,
  executionByConfigId,
  selectedFile,
  active,
  onActiveConfigChange,
}: {
  configs: ITaskConfig<TProcessingCampaignMeta>[];
  executionByConfigId: Map<string, ITaskActivity | null>;
  selectedFile: TActivityCustomFile | undefined;
  active: ITaskConfig<TProcessingCampaignMeta> | null;
  onActiveConfigChange(config: ITaskConfig<TProcessingCampaignMeta>): void;
}): TSkeletonizationViews {
  return {
    sidePanelBar: active && (
      <FinishedRunPicker
        configs={configs}
        executionByConfigId={executionByConfigId}
        activeId={active.id}
        onChange={onActiveConfigChange}
      />
    ),
    hasSidePanel: hasSidePanel(selectedFile),
    meshId: shownMeshId(configs, executionByConfigId, selectedFile?.entity.id, active),
  };
}

type Props = {
  campaignId: string;
  campaignOriginAction: TScanConfigCampaignOriginActionDict;
  isCampaignIdChanged: boolean;
  /** obi-one + entitycore task types for this workflow (from its definition) */
  taskTypeBindings: TWorkflowTaskTypeBindings;
  i18n?: TScanConfigWorkflowI18n;
};

export function ProcessingTab({
  campaignId,
  campaignOriginAction,
  isCampaignIdChanged,
  taskTypeBindings,
  i18n,
}: Props) {
  const context = useWorkspace();
  const text = scanConfigMessages(ScanConfigActivity.Process, i18n);
  const isSkeletonization = taskTypeBindings.obiOne === ObiOneTaskTypeDict.Skeletonization;

  const { mutateAsync: runProcessing, isPending: runProcessingPending } = useTaskLaunchMutation({
    context,
    obiOneTaskType: taskTypeBindings.obiOne,
    executionActivityType: taskTypeBindings.execution,
    notificationKey: 'processing-config-error',
    failureMessage: text.GenericFailed,
    logTopic: 'Processing',
    requiresConsent: true,
  });

  const { configGenerationLoading, configsResponse, configsLoading } =
    useTaskRunner<TProcessingCampaignMeta>({
      context,
      campaignId,
      configGenerationActivityType: taskTypeBindings.configGeneration,
      executionActivityType: taskTypeBindings.execution,
      taskConfigType: taskTypeBindings.config,
      pauseExecutionPolling: runProcessingPending,
      loadExecutions: false,
    });

  const configs = useMemo(() => configsResponse?.configList ?? [], [configsResponse?.configList]);

  const {
    state: { activeConfig, selectedFile, executionByConfigId },
    act,
    selectableConfigIds,
    resolvedSelectedConfigIds,
  } = useTaskTabState<TProcessingCampaignMeta>(campaignId, configs);

  const resolvedActiveConfig = activeConfig ?? configs[0] ?? null;

  const activeConfigExecution = useMemo(() => {
    if (!resolvedActiveConfig) return undefined;
    return executionByConfigId.get(resolvedActiveConfig.id) ?? undefined;
  }, [executionByConfigId, resolvedActiveConfig]);

  const activeConfigExecStatus = activeConfigExecution?.status;
  const activeExecutionJobId = activeConfigExecution?.execution_id ?? undefined;
  const taskLogsViewerEnabled = !!resolvedActiveConfig && !!activeExecutionJobId;
  const taskLogsShouldReadSnapshot =
    !!activeConfigExecStatus && isTerminalActivityStatus(activeConfigExecStatus);

  const onRun = async (configIdsToRun: string[]) => {
    await runProcessing(configIdsToRun);
    act.onLaunched();
  };

  const costModalItems = useMemo(
    () =>
      (configsResponse?.configList ?? [])
        .filter((c) => resolvedSelectedConfigIds.includes(c.id))
        .map((c) => ({ id: c.id, name: c.name })),
    [configsResponse?.configList, resolvedSelectedConfigIds]
  );

  const { openModal, modal: costConfirmationModal } = useCostConfirmation({
    items: costModalItems,
    taskType: taskTypeBindings.obiOne,
    workflowLabel: text.WorkflowLabel,
    context,
    onConfirm: onRun,
  });

  const launchBtnLabelPrefix = resolvedSelectedConfigIds.length
    ? `(${resolvedSelectedConfigIds.length})`
    : '';
  const loading = configGenerationLoading || configsLoading;

  const skeletonization = isSkeletonization
    ? skeletonizationViews({
        configs,
        executionByConfigId,
        selectedFile,
        active: resolvedActiveConfig,
        onActiveConfigChange: act.onActiveConfigChange,
      })
    : NO_SKELETONIZATION_VIEWS;

  return (
    <>
      <ResultsLayout
        campaignId={campaignId}
        sidePanelBar={skeletonization.sidePanelBar}
        hasSidePanel={skeletonization.hasSidePanel}
        left={
          <div className="flex h-full w-full flex-col gap-4 overflow-y-hidden">
            <TaskConfigSelectionList
              campaignId={campaignId}
              configs={configs}
              selectableConfigIds={selectableConfigIds}
              selectedConfigIds={resolvedSelectedConfigIds}
              activeConfigId={resolvedActiveConfig?.id}
              loading={loading}
              selectionDisabled={runProcessingPending}
              fallbackColor="#8c8c8c"
              context={context}
              executionActivityType={taskTypeBindings.execution}
              pauseStatusPolling={runProcessingPending}
              executionByConfigId={executionByConfigId}
              onSelectConfig={act.onActiveConfigChange}
              onCheckedChange={act.onCheckedChange}
              onToggleSelectAll={act.onToggleSelectAll}
              onExecutionLoad={act.onExecutionLoad}
            />
            <TaskLaunchButton
              label={text.Launch}
              countLabel={launchBtnLabelPrefix}
              pending={runProcessingPending}
              disabled={runProcessingPending || resolvedSelectedConfigIds.length === 0}
              onClick={openModal}
              className="rounded-full"
            />
          </div>
        }
        middle={
          !!resolvedActiveConfig && (
            <div className="h-full w-full">
              <InOutFiles
                config={resolvedActiveConfig}
                execStatus={activeConfigExecStatus}
                execution={activeConfigExecution}
                selectedFile={selectedFile}
                context={context}
                campaignOrigin={campaignOriginAction}
                outputName={text.OutputName}
                opensOnResult={isSkeletonization}
                onSelect={act.onSelectedFileChange}
              />
            </div>
          )
        }
        right={
          <>
            {selectedFile?.renderer === ActivityCustomFileRenderer.Default && (
              <FileViewer file={selectedFile} className="h-full w-full" context={context} />
            )}
            {selectedFile?.renderer === ActivityCustomFileRenderer.MiniDetailView && (
              <div className="h-full w-full">
                <GeneratedEntity file={selectedFile} meshId={skeletonization.meshId} />
              </div>
            )}
            {selectedFile?.renderer === ActivityCustomFileRenderer.TaskConfigurationViewer && (
              <TaskConfigurationViewer
                skipStream
                jobId={activeExecutionJobId}
                workspace={context}
                configId={resolvedActiveConfig?.id}
                enabled={taskLogsViewerEnabled}
                campaignOriginAction={campaignOriginAction}
                isCampaignIdChanged={isCampaignIdChanged}
              />
            )}
            {selectedFile?.renderer === ActivityCustomFileRenderer.TaskLogsViewer && (
              <TaskLogsViewer
                jobId={activeExecutionJobId}
                workspace={context}
                configId={resolvedActiveConfig?.id}
                enabled={taskLogsViewerEnabled}
                skipStream={taskLogsShouldReadSnapshot}
                campaignOriginAction={campaignOriginAction}
                isCampaignIdChanged={isCampaignIdChanged}
              />
            )}
          </>
        }
      />
      {costConfirmationModal}
    </>
  );
}
