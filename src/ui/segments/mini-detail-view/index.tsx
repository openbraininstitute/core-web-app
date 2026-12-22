'use client';

import { CloseOutlined } from '@ant-design/icons';
import { Image } from 'antd';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { match, P } from 'ts-pattern';

import { ExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import { AssetLabel } from '@/api/entitycore/types/shared/global';
import { DETAIL_PREVIEW_DPI } from '@/api/thumbnail-svc';
import { type TViewVariant, ViewVariant, WorkspaceSection } from '@/constants';
import { getFieldDefinition } from '@/entity-configuration/definitions';
import { renderPreview } from '@/entity-configuration/definitions/renderer';
import {
  getViewDefinitionByExtendedType,
  withLifecycleStatusLast,
} from '@/entity-configuration/definitions/view-defs';
import { NotebookActions } from '@/features/notebooks/components/mini-detail-actions';
import {
  NotebookCellsPreview,
  NotebookGalleryPreview,
} from '@/features/notebooks/renderer/notebook-viewer';
import {
  DISMISSABLE_ATTRIBUTE,
  useDismissOnOutsideInteraction,
} from '@/hooks/use-dismiss-on-outside-interaction';
import { Card, CardTitle } from '@/ui/molecules/card';
import { ExpandableText } from '@/ui/molecules/more-less-text';
import {
  makeSelectEntityClickEvent,
  useMiniDetailView,
  useSelectEntityClickEvent,
} from '@/ui/segments/mini-detail-view/event';
import { CircuitPreview } from '@/ui/segments/mini-detail-view/previews/circuit-preview';
import { EFeatureExtractionResultPreview } from '@/ui/segments/mini-detail-view/previews/efeature-extraction-result-preview';
import { ExtracellularRecordingArrayPreview } from '@/ui/segments/mini-detail-view/previews/extracellular-recording-array-preview';
import { MEModelPreview } from '@/ui/segments/mini-detail-view/previews/me-model-preview';
import { SingleNeuronSimulationPreview } from '@/ui/segments/mini-detail-view/previews/single-neuron-simulation-preview';
import { SingleNeuronSynaptomePreview } from '@/ui/segments/mini-detail-view/previews/single-neuron-synaptome-preview';
import { cn } from '@/utils/css-class';

import { WorkflowBuildActions } from './actions/build';
import { DataActions } from './actions/data';
import { WorkflowActions } from './actions/simulate-extract-process';
import { resolveInteractiveViewer } from './interactive-viewers';

import type {
  EntityCoreObjectTypes,
  IMEModel,
  ISingleNeuronSimulation,
  ISingleNeuronSynaptome,
  ISingleNeuronSynaptomeSimulation,
} from '@/api/entitycore/types';
import type { IAnalysisNotebookTemplate } from '@/api/entitycore/types/entities/analysis-notebook-template';
import type { ICircuit } from '@/api/entitycore/types/entities/circuit';
import type { ISimulatableExtracellularRecordingArray } from '@/api/entitycore/types/entities/simulatable-extracellular-recording-array';
import type { ITaskResult } from '@/api/entitycore/types/entities/task-result';
import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { EntityCoreResource } from '@/api/entitycore/types/shared/global';
import type { TVirtualLab } from '@/api/virtual-lab-svc/queries/types';
import type { TWorkspaceSection } from '@/constants';

// The listing beside the panel: picking another row swaps the record, the toolbar and pager
// keep the panel open while paging or filtering.
const LISTING_CHROME_SELECTOR = [
  '.ag-row',
  '[data-testid="data-grid-toolbar"]',
  '[data-testid="data-grid-search"]',
  '[data-testid="data-grid-pagination"]',
  '[data-testid="workflow-browse-use-selection"]',
].join(',');

type Props = {
  section?: TWorkspaceSection;
  dataType: TExtendedEntitiesTypeDict;
  hideUseModelAction?: boolean;
  /** open "View details" in a new tab, e.g. from a config editor that navigating away would lose */
  openDetailsInNewTab?: boolean;
  workflowTargetType?: TExtendedEntitiesTypeDict;
  /** Pass a predicate where the listing can mix public and owned records. */
  isPrivate?: boolean | ((record: EntityCoreObjectTypes) => boolean);
  virtualLabData?: TVirtualLab;
};

export function MiniDetailView<T extends EntityCoreObjectTypes>({
  section = WorkspaceSection.Data,
  dataType,
  hideUseModelAction,
  openDetailsInNewTab,
  workflowTargetType,
  isPrivate = true,
  virtualLabData,
}: Props) {
  const [record, setRecord] = useState<T | null>(null);
  const { mdv, setMdv } = useMiniDetailView();

  const [instant, setInstant] = useState(false);
  useSelectEntityClickEvent<T>((event) => {
    setRecord(event.detail.data);
    setInstant(Boolean(event.detail.instant));
  });

  useEffect(() => {
    if (!mdv && record) {
      setRecord(null);
    }
  }, [mdv, record]);

  const onClose = () => {
    setMdv(false);
    setRecord(null);
    makeSelectEntityClickEvent({ data: null, display: false });
  };

  useEffect(() => {
    return () => {
      setMdv(false);
    };
  }, [setMdv]);

  return (
    <MiniDetailViewRenderer
      section={section}
      record={record}
      dataType={dataType}
      onClose={onClose}
      dismissOnOutsideInteraction
      skipEnterAnimation={instant}
      hideUseModelAction={hideUseModelAction}
      openDetailsInNewTab={openDetailsInNewTab}
      workflowTargetType={workflowTargetType}
      isPrivate={typeof isPrivate === 'function' ? Boolean(record && isPrivate(record)) : isPrivate}
      virtualLabData={virtualLabData}
    />
  );
}

export function MiniDetailViewRenderer<T extends EntityCoreObjectTypes>({
  section,
  record,
  dataType,
  onClose,
  theme = 'default',
  enableAnimation = true,
  skipEnterAnimation = false,
  hideUseModelAction,
  openDetailsInNewTab,
  workflowTargetType,
  isPrivate = true,
  virtualLabData,
  interactive,
  bare,
  dismissOnOutsideInteraction = false,
}: {
  section: TWorkspaceSection;
  record: T | null;
  dataType: TExtendedEntitiesTypeDict;
  onClose?: () => void;
  theme?: TViewVariant;
  enableAnimation?: boolean;
  /** appears in place, still animating out on close */
  skipEnterAnimation?: boolean;
  hideUseModelAction?: boolean;
  openDetailsInNewTab?: boolean;
  workflowTargetType?: TExtendedEntitiesTypeDict;
  isPrivate?: boolean;
  virtualLabData?: TVirtualLab;
  /** The host has room for a live viewer, for entity types that have one. */
  interactive?: boolean;
  /** In a box of the host's own: no border or shadow of a card around it. */
  bare?: boolean;
  /** Close the panel on click outside it or Esc. */
  dismissOnOutsideInteraction?: boolean;
}) {
  const panelRef = useDismissOnOutsideInteraction<HTMLDivElement>({
    enabled: dismissOnOutsideInteraction && Boolean(record),
    onDismiss: onClose,
    ignoreSelector: LISTING_CHROME_SELECTOR,
  });

  if (!record) return null;
  const interactiveViewer = interactive ? resolveInteractiveViewer(dataType ?? record.type) : null;
  const viewConfig = getViewDefinitionByExtendedType(dataType ?? record.type);
  const miniConfig = withLifecycleStatusLast(viewConfig?.miniDetailView);
  const typePreview = match({ type: record.type })
    .with({ type: P.nullish }, () => null)
    .with(
      {
        type: P.union(
          ExtendedEntitiesTypeDict.ExperimentalBoutonDensity,
          ExtendedEntitiesTypeDict.ExperimentalSynapsesPerConnection,
          ExtendedEntitiesTypeDict.ExperimentalNeuronDensity
        ),
      },
      () => null
    )
    .with(
      {
        type: P.union(
          ExtendedEntitiesTypeDict.CellMorphology,
          ExtendedEntitiesTypeDict.ElectricalCellRecording,
          ExtendedEntitiesTypeDict.IonChannelRecording,
          ExtendedEntitiesTypeDict.Emodel
        ),
      },
      () => {
        return (
          <div
            className="mt-5 flex w-full items-center justify-center rounded-md bg-white"
            key={record.id}
          >
            {renderPreview(
              record as unknown as EntityCoreResource,
              undefined,
              undefined,
              'rounded-md h-full relative w-full!',
              'w-full! h-[200px]! flex!',
              true,
              (src) => (
                <Image
                  alt={`${record.name} preview`}
                  src={src}
                  rootClassName=" w-full  h-80"
                  className="max-h-full w-full rounded-md object-contain"
                />
              ),
              undefined,
              undefined,
              DETAIL_PREVIEW_DPI
            )}
          </div>
        );
      }
    )
    .with(
      {
        type: P.union(ExtendedEntitiesTypeDict.IonChannelModel),
      },
      () => {
        return (
          <div
            className="mt-5 flex w-full items-center justify-center rounded-md bg-white"
            key={record.id}
          >
            {renderPreview(
              record as unknown as EntityCoreResource,
              undefined,
              undefined,
              'rounded-md h-full relative w-full!',
              'w-full! h-[200px]! flex!',
              true,
              (src) => (
                <Image
                  alt={`${record.name} preview`}
                  src={src}
                  rootClassName=" w-full  h-80"
                  className="max-h-full w-full rounded-md object-contain"
                />
              ),
              'assetLabel',
              AssetLabel.ion_channel_model_thumbnail
            )}
          </div>
        );
      }
    )
    .with(
      {
        type: ExtendedEntitiesTypeDict.Memodel,
      },
      () => {
        return (
          <div className="mt-5 w-full" key={record.id}>
            <MEModelPreview record={record as IMEModel} />
          </div>
        );
      }
    )
    .with(
      {
        type: ExtendedEntitiesTypeDict.SingleNeuronSynaptome,
      },
      () => (
        <div className="mt-5 w-full" key={record.id}>
          <SingleNeuronSynaptomePreview record={record as ISingleNeuronSynaptome} />
        </div>
      )
    )
    .with(
      {
        type: P.union(
          ExtendedEntitiesTypeDict.SingleNeuronSimulation,
          ExtendedEntitiesTypeDict.SingleNeuronSynaptomeSimulation
        ),
      },
      () => (
        <div className="mt-5 w-full" key={record.id}>
          <SingleNeuronSimulationPreview
            record={record as ISingleNeuronSimulation | ISingleNeuronSynaptomeSimulation}
          />
        </div>
      )
    )
    .with(
      {
        type: ExtendedEntitiesTypeDict.Circuit,
      },
      () => {
        return (
          <div className="mt-5 w-full" key={record.id}>
            <CircuitPreview record={record as ICircuit} />
          </div>
        );
      }
    )
    .with(
      {
        type: ExtendedEntitiesTypeDict.SimulatableExtracellularRecordingArray,
      },
      () => {
        return (
          <div className="mt-5 w-full" key={record.id}>
            <ExtracellularRecordingArrayPreview
              record={record as ISimulatableExtracellularRecordingArray}
            />
          </div>
        );
      }
    )
    .with(
      {
        type: ExtendedEntitiesTypeDict.AnalysisNotebookResult,
      },
      () => (
        <NotebookGalleryPreview
          key={record.id}
          record={record as unknown as IAnalysisNotebookTemplate}
        />
      )
    )
    .with(
      {
        type: ExtendedEntitiesTypeDict.AnalysisNotebookTemplate,
      },
      () => (
        <NotebookCellsPreview
          key={record.id}
          record={record as unknown as IAnalysisNotebookTemplate}
        />
      )
    )
    .otherwise(() => null);

  // task results share the generic `task_result` type; only the listing type tells them apart
  const preview =
    dataType === ExtendedEntitiesTypeDict.EFeatureExtractionResult ? (
      <EFeatureExtractionResultPreview key={record.id} record={record as unknown as ITaskResult} />
    ) : (
      typePreview
    );

  const actions = match({ section })
    .with({ section: WorkspaceSection.Data }, () => (
      <DataActions
        record={record}
        dataType={dataType}
        theme={theme}
        openDetailsInNewTab={openDetailsInNewTab}
      />
    ))
    .with({ section: WorkspaceSection.Notebooks }, () => (
      <NotebookActions
        record={record}
        dataType={dataType}
        theme={theme}
        isPrivate={isPrivate}
        virtualLabData={virtualLabData}
      />
    ))
    .with(
      {
        section: P.union(
          WorkspaceSection.SimulateWorkflow,
          WorkspaceSection.ExtractWorkflow,
          WorkspaceSection.ProcessWorkflow,
          // only reached from Optimize's and Validate's scan-config pickers, which hide "Use model"
          WorkspaceSection.OptimizeWorkflow,
          WorkspaceSection.ValidateWorkflow
        ),
      },
      ({ section }) => (
        <WorkflowActions
          record={record}
          dataType={dataType}
          section={section}
          hideUseModelAction={hideUseModelAction}
          openDetailsInNewTab={openDetailsInNewTab}
          workflowTargetType={workflowTargetType}
        />
      )
    )
    .with(
      {
        section: P.union(WorkspaceSection.ScanConfigBuildWorkflow, WorkspaceSection.BuildWorkflow),
      },
      () => (
        <WorkflowBuildActions
          record={record}
          dataType={dataType}
          hideUseModelAction={hideUseModelAction}
          openDetailsInNewTab={openDetailsInNewTab}
          workflowTargetType={workflowTargetType}
        />
      )
    )
    .otherwise(() => null);

  return (
    <AnimatePresence>
      {record && (
        <motion.div
          key="mini-detail-view"
          ref={panelRef}
          {...{ [DISMISSABLE_ATTRIBUTE]: '' }}
          initial={enableAnimation && !skipEnterAnimation ? { x: 300, opacity: 0 } : undefined}
          animate={enableAnimation ? { x: 0, opacity: 1 } : undefined}
          exit={enableAnimation ? { x: 300, opacity: 0 } : undefined}
          transition={
            enableAnimation
              ? {
                  type: 'spring',
                  stiffness: 320,
                  damping: 33,
                  mass: 0.9,
                  opacity: { duration: 0.2 },
                }
              : undefined
          }
          style={{ willChange: 'transform, opacity' }}
          className="h-full"
        >
          <Card
            id="mini-viewer"
            data-testid="mini-viewer"
            borderless={bare}
            shadowless={bare}
            className={cn(
              'bg-primary-9 relative h-full gap-0.5 rounded-2xl py-0 pr-1 pl-2 text-white',
              {
                'bg-white text-primary-9': theme === 'light',
              }
            )}
          >
            <CardTitle
              className={cn(
                'bg-primary-9 sticky top-0 flex items-start justify-between gap-4 rounded-2xl px-5 pt-4 pb-2',
                {
                  'bg-white text-primary-9': theme === 'light',
                }
              )}
            >
              <h1
                data-testid="mini-detail-name"
                className="text-2xl font-bold break-all"
                title={record.name}
              >
                {record.name}
              </h1>
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className={cn('mt-1.5 rounded-full p-2 hover:bg-white/20', {
                    'hover:bg-gray-100': theme === ViewVariant.Light,
                  })}
                >
                  <CloseOutlined
                    className={cn('text-white', {
                      'text-primary-9': theme === ViewVariant.Light,
                    })}
                  />
                </button>
              )}
            </CardTitle>
            <div
              className={cn('primary-scrollbar h-[calc(100%-90px)] w-full overflow-auto px-5', {
                'bg-white text-primary-9 secondary-scrollbar': theme === 'light',
                'flex flex-col': interactiveViewer,
              })}
            >
              {record.description && (
                <ExpandableText
                  id="record-description"
                  text={record.description}
                  collapsedLines={2}
                  className={cn(
                    'text-primary-3 text-base leading-6 transition-all duration-300 lg:text-lg',
                    {
                      'text-gray-800': theme === 'light',
                    }
                  )}
                  btnWrapperClassName="mb-2 mt-0"
                >
                  {({ isExpanded, toggle }) => (
                    <button
                      type="button"
                      onClick={toggle}
                      className={cn(
                        'text-white/90 underline decoration-white/40 underline-offset-4 transition-colors hover:text-white',
                        'text-xs',
                        {
                          'text-gray-800': theme === 'light',
                        }
                      )}
                    >
                      {isExpanded ? 'Show less' : 'Show more'}
                    </button>
                  )}
                </ExpandableText>
              )}
              {interactiveViewer ? (
                <div
                  data-testid="mini-detail-interactive-viewer"
                  className={cn(
                    'mt-5 min-h-[320px]',
                    interactiveViewer.sizing === 'fill' ? 'flex-1' : 'flex-[1_0_auto]'
                  )}
                >
                  <interactiveViewer.Viewer key={record.id} record={record} />
                </div>
              ) : (
                (preview ?? (
                  <div
                    className={cn('bg-primary-3 my-4 h-px w-full', {
                      'bg-gray-400': theme === 'light',
                    })}
                  />
                ))
              )}
              <div className="mb-5 grid grid-flow-row-dense grid-cols-2 items-start justify-between gap-2 pt-4">
                {miniConfig?.map((o) => {
                  const field = getFieldDefinition(o.field);
                  return (
                    <div
                      key={o.field}
                      data-testid={`mini-detail-property-${o.field}`}
                      className={cn(
                        'flex flex-col items-baseline justify-start gap-1',
                        o.className
                      )}
                    >
                      <div
                        className={cn('text-primary-3 text-base font-light', {
                          'text-label': theme === 'light',
                        })}
                      >
                        {field?.title}
                      </div>
                      <div
                        className={cn('max-w-full text-base font-bold wrap-break-word text-white', {
                          'text-primary-8': theme === 'light',
                        })}
                      >
                        {field?.render?.(record)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            {actions}
          </Card>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default MiniDetailView;
