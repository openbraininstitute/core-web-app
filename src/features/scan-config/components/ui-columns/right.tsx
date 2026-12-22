'use client';

import { CloseOutlined } from '@ant-design/icons';
import { isEqual } from 'es-toolkit';
import dynamic from 'next/dynamic';
import { useParams, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo } from 'react';
import { match } from 'ts-pattern';

import { ViewVariant, WorkspaceSection } from '@/constants';
import { resolveViewerFeaturesForEntityType } from '@/entity-configuration/domain/helpers';
import { useScanConfigWorkflowEditorField } from '@/features/scan-config/bridge/editor-context';
import {
  ScanConfigEntityPreviewOrigin,
  usePreviewRecord,
  useSetScanConfigEntityPreview,
} from '@/features/scan-config/bridge/entity-preview';
import {
  type TScanConfigSettingsPanel,
  useScanConfigSettingsPanel,
  useSetScanConfigSettingsPanel,
} from '@/features/scan-config/bridge/settings-panel';
import { useBlockTypeToConfigKey } from '@/features/scan-config/components/hooks/schema';
import {
  RightPreviewModeDict,
  resolveHostNeuronOpacity,
  resolveRightPreviewMode,
} from '@/features/scan-config/components/model-preview/helpers';
import { MORPHOLOGY_LOCATIONS_CONFIG_KEY } from '@/features/scan-config/components/model-preview/morphology-locations-block';
import { useViewerConfig } from '@/features/scan-config/components/model-preview/viewer-config';
import { NEURON_SETS_SECTION } from '@/features/scan-config/types';
import { useConfigValue, useWholeConfig } from '@/features/scan-config/use-config-store';
import {
  resolveEntityIdsFromConfigForm,
  resolveEntityRefsFromConfigForm,
} from '@/features/scan-config/workflow/workflow-schema-selection';
import { Skeleton } from '@/ui/molecules/skeleton';
import { MiniDetailViewRenderer } from '@/ui/segments/mini-detail-view';
import { resolveBrowseTypeForFromIdType } from '@/ui/segments/workflows/config/scan-config-binding';
import { cn } from '@/utils/css-class';

import { usePinnedEntityPreview } from './use-pinned-entity-preview';

import type { EntityCoreObjectTypes } from '@/api/entitycore/types';
import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { IEntityViewerFeatures } from '@/entity-configuration/domain/viewer-config';
import type { TSchemaMappingConfiguration } from '@/features/scan-config/components/hooks/schema';
import type {
  Config,
  ConfigSchema,
  TScanConfigActivity,
  TSupportedEntitiesForScanConfiguration,
} from '@/features/scan-config/types';
import type { Nullish } from '@/utils/type';

const ModelPreview = dynamic(
  () => import('@/features/scan-config/components/model-preview').then((m) => m.ModelPreview),
  { ssr: false }
);

const IonChannelModelRecordingRender = dynamic(
  () =>
    import('@/features/scan-config/components/model-preview/ion-channel-figure-viewer').then(
      (m) => m.IonChannelModelRecordingRender
    ),
  { ssr: false }
);

const EFeaturesPreviewPanel = dynamic(
  () =>
    import(
      '@/features/scan-config/components/ui-elements/select-efeatures-by-protocol/preview-panel'
    ).then((m) => m.EFeaturesPreviewPanel),
  { ssr: false }
);

type RightProps = {
  activity: TScanConfigActivity;
  entityType: TExtendedEntitiesTypeDict;
  entity: TSupportedEntitiesForScanConfiguration | Nullish;
  selectedEntry: string;
  selectedRootElement: string;
  /** Add a block to a root element and open it, for a 3D action that creates one. */
  onCreateEntry: (rootElement: string, block: Record<string, unknown>) => void;
  setConfig: (newConfig: Config | ((prev: Config) => Config)) => void;
  /** Root scan-config schema; previews that describe the whole configuration read it. */
  schema: ConfigSchema;
  /** What the circuit offers the form, of which the table's neuron sets may say only that. */
  schemaMappingConfig: TSchemaMappingConfiguration | undefined;
  /**
   * The config can no longer be edited (campaign generated, generation in
   * flight, read-only host, …). Electrode overlays then render static: without
   * a write path the viewer offers no drag/rotate handles at all.
   */
  locked?: boolean;
  /** In a box of its own: the 3D runs to its edges, and the other panes keep clear of its corners. */
  inset?: boolean;
};

/**
 * Clear the entity mini-detail when the workflow session / origin / model changes.
 *
 * Kept as a hook so {@link Right} stays a thin composition of preview variants.
 */
function useClearEntityPreviewOnNavigation(entityId: string | undefined) {
  const setEntityPreview = useSetScanConfigEntityPreview();
  const params = useParams();
  const searchParams = useSearchParams();
  const sessionId = params?.id;
  const origin = searchParams.get('origin') ?? '';

  // biome-ignore lint/correctness/useExhaustiveDependencies: clear stale preview when route session or entity changes
  useEffect(() => {
    setEntityPreview(null);
  }, [sessionId, origin, entityId, setEntityPreview]);
}

function useHostNeuronOpacity(): number | undefined {
  const workflowField = useScanConfigWorkflowEditorField();
  return resolveHostNeuronOpacity(workflowField?.configureBinding?.generatedApiPath);
}

/** Browse-selection overlay: loaded mini-detail or loading skeleton. */
export function EntityPreviewPane({
  dataType,
  record,
  pinned,
  inset,
}: {
  dataType: TExtendedEntitiesTypeDict;
  record: EntityCoreObjectTypes | null;
  pinned?: boolean;
  inset?: boolean;
}) {
  const setEntityPreview = useSetScanConfigEntityPreview();

  return (
    <div
      id="scan-config-controls-right-mini-detail"
      className="h-full min-h-0 overflow-auto rounded-lg secondary-scrollbar"
    >
      {record ? (
        <MiniDetailViewRenderer
          bare={inset}
          section={WorkspaceSection.Data}
          record={record}
          dataType={dataType}
          theme={ViewVariant.Light}
          enableAnimation={false}
          hideUseModelAction
          // leaving the page would lose the config being viewed or edited
          openDetailsInNewTab
          interactive
          dismissOnOutsideInteraction={!pinned}
          onClose={pinned ? undefined : () => setEntityPreview(null)}
        />
      ) : (
        <Skeleton className="h-full w-full rounded-lg" />
      )}
    </div>
  );
}

const NO_IDS: string[] = [];

const hasNeuronSetsSection = (config: Config) => NEURON_SETS_SECTION in config;

function EFeaturesPane({ schema }: { schema: ConfigSchema }) {
  const config = useWholeConfig();

  return <EFeaturesPreviewPanel config={config} schema={schema} />;
}

function IonChannelPreviewPane({
  selectedRootElement,
  selectedEntry,
  inset,
}: {
  selectedRootElement: string;
  selectedEntry: string;
  inset?: boolean;
}) {
  const config = useWholeConfig();

  return (
    <div
      id="scan-config-controls-right-preview"
      className={cn('rounded-lg h-full', inset && 'p-3')}
    >
      <IonChannelModelRecordingRender
        selectedRootElement={selectedRootElement}
        selectedEntry={selectedEntry}
        config={config}
      />
    </div>
  );
}

function CircuitModelPreviewPane({
  entity,
  setConfig,
  selectedRootElement,
  selectedEntry,
  onCreateEntry,
  schema,
  schemaMappingConfig,
  defaultNeuronOpacity,
  viewerFeatures,
  locked,
}: {
  entity: TSupportedEntitiesForScanConfiguration;
  setConfig: RightProps['setConfig'];
  schema: ConfigSchema;
  selectedRootElement: string;
  selectedEntry: string;
  onCreateEntry: (rootElement: string, block: Record<string, unknown>) => void;
  schemaMappingConfig: TSchemaMappingConfiguration | undefined;
  defaultNeuronOpacity: number | undefined;
  viewerFeatures: IEntityViewerFeatures;
  locked?: boolean;
}) {
  const config = useViewerConfig();
  const hasNeuronSets = useConfigValue(hasNeuronSetsSection);
  // Omitting `onConfigChange` while locked is what makes 3D editing read-only.
  const blockTypeToConfigKey = useBlockTypeToConfigKey(schema);
  const locationBlockTypes = useMemo(
    () =>
      Object.keys(blockTypeToConfigKey).filter(
        (type) => blockTypeToConfigKey[type] === MORPHOLOGY_LOCATIONS_CONFIG_KEY
      ),
    [blockTypeToConfigKey]
  );
  const neuronSetProperties = schemaMappingConfig?.properties?.NodePropertyUniqueValuesByPopulation;
  const form = useMemo(
    () => ({
      config,
      hasNeuronSets,
      onConfigChange: locked ? undefined : setConfig,
      selectedRootElement,
      selectedEntry,
      onCreateEntry: locked ? undefined : onCreateEntry,
      locationBlockTypes,
      neuronSetProperties,
    }),
    [
      config,
      hasNeuronSets,
      setConfig,
      selectedRootElement,
      selectedEntry,
      onCreateEntry,
      locked,
      locationBlockTypes,
      neuronSetProperties,
    ]
  );

  return (
    <div
      id="scan-config-controls-right-preview"
      className="h-full min-h-0 overflow-hidden rounded-lg"
    >
      <div
        className="h-full min-h-0 overflow-hidden rounded-lg"
        id="scan-config-right-model-preview"
      >
        <ModelPreview
          model={entity}
          form={form}
          defaultNeuronOpacity={defaultNeuronOpacity}
          viewerFeatures={viewerFeatures}
        />
      </div>
    </div>
  );
}

function EmptyPreviewPane() {
  return <div id="scan-config-controls-right-preview" className="rounded-lg h-full" />;
}

/**
 * Host for a field's settings form.
 *
 * Only the frame and the mount point live here; the field portals the form itself in, so it keeps
 * reading the live schema and config rather than a snapshot taken when the panel opened.
 */
function SettingsPane({ panel }: { panel: TScanConfigSettingsPanel }) {
  const setPanel = useSetScanConfigSettingsPanel();

  useEffect(() => {
    return () => setPanel({ slot: null, headerSlot: null });
  }, [setPanel]);

  return (
    <div
      id="scan-config-controls-right-settings"
      className="flex h-full min-h-0 flex-col overflow-hidden rounded-lg bg-white px-4 py-3"
    >
      <header className="mb-3 flex shrink-0 items-center gap-3">
        <h3 className="text-primary-9 shrink-0 text-lg font-bold">{panel.title}</h3>
        <div
          ref={(node) => setPanel({ headerSlot: node })}
          className="flex min-w-0 flex-1 justify-center"
        />
        <button
          type="button"
          aria-label="Close settings"
          onClick={() => setPanel({ open: null })}
          className="shrink-0"
        >
          <CloseOutlined className="text-primary-9!" />
        </button>
      </header>

      <div
        ref={(node) => setPanel({ slot: node })}
        className="secondary-scrollbar min-h-0 flex-1 overflow-y-auto"
      />
    </div>
  );
}

/**
 * Scan-config right column: exclusive preview variants (entity mini-detail,
 * ion-channel figure, e-feature traces, or circuit model). Mode is derived during render.
 */
export function Right({
  activity,
  entityType,
  entity,
  selectedEntry,
  selectedRootElement,
  onCreateEntry,
  setConfig,
  schema,
  schemaMappingConfig,
  locked,
  inset,
}: RightProps) {
  useClearEntityPreviewOnNavigation(entity?.id);
  const defaultNeuronOpacity = useHostNeuronOpacity();
  const workflowField = useScanConfigWorkflowEditorField();
  const configureBinding = workflowField?.configureBinding;
  const pinned = !!configureBinding?.pinEntityPreview;
  const selectPinnedIds = useCallback(
    (config: Config) => (pinned ? resolveEntityIdsFromConfigForm(schema, config) : NO_IDS),
    [pinned, schema]
  );
  usePinnedEntityPreview({
    dataType: pinned ? configureBinding?.scanConfigEntityType : undefined,
    ids: useConfigValue(selectPinnedIds, isEqual),
  });

  const selectInputFromIdType = useCallback(
    (config: Config) => resolveEntityRefsFromConfigForm(schema, config)[0]?.type,
    [schema]
  );
  const inputFromIdType = useConfigValue(selectInputFromIdType);
  const inputEntityType =
    configureBinding && inputFromIdType
      ? resolveBrowseTypeForFromIdType(configureBinding, inputFromIdType)
      : undefined;

  // Source entity owns the viewer; targetType is workflow intent only.
  const viewerFeatures = resolveViewerFeaturesForEntityType(
    inputEntityType ?? (entityType as TExtendedEntitiesTypeDict),
    {
      section: workflowField?.workspaceSection,
      activity: workflowField?.activity ?? activity,
      targetType: workflowField?.targetType,
    }
  );

  const {
    preview: entityPreview,
    record: previewRecord,
    isLoading: isPreviewLoading,
  } = usePreviewRecord();

  const settingsPanel = useScanConfigSettingsPanel();

  const mode = resolveRightPreviewMode({
    settingsPanelActive: Boolean(settingsPanel),
    entityPreviewActive: Boolean(entityPreview && (previewRecord || isPreviewLoading)),
    entityPreviewFromSelection: entityPreview?.origin === ScanConfigEntityPreviewOrigin.Selection,
    activity,
    entityType,
    hasEntity: Boolean(entity),
  });

  return match(mode)
    .with(RightPreviewModeDict.Settings, () =>
      settingsPanel ? <SettingsPane panel={settingsPanel} /> : <EmptyPreviewPane />
    )
    .with(RightPreviewModeDict.EntityPreview, () =>
      entityPreview ? (
        <EntityPreviewPane
          dataType={entityPreview.dataType}
          record={(previewRecord as EntityCoreObjectTypes | null) ?? null}
          pinned={pinned}
          inset={inset}
        />
      ) : (
        <EmptyPreviewPane />
      )
    )
    .with(RightPreviewModeDict.IonChannel, () => (
      <IonChannelPreviewPane
        selectedRootElement={selectedRootElement}
        selectedEntry={selectedEntry}
        inset={inset}
      />
    ))
    .with(RightPreviewModeDict.EFeatures, () => (
      <div
        id="scan-config-controls-right-efeatures"
        className="h-full bg-white min-h-0 overflow-y-auto secondary-scrollbar rounded-xl"
      >
        <EFeaturesPane schema={schema} />
      </div>
    ))
    .with(RightPreviewModeDict.CircuitModel, () =>
      entity ? (
        <CircuitModelPreviewPane
          entity={entity}
          setConfig={setConfig}
          selectedRootElement={selectedRootElement}
          selectedEntry={selectedEntry}
          onCreateEntry={onCreateEntry}
          schema={schema}
          schemaMappingConfig={schemaMappingConfig}
          defaultNeuronOpacity={defaultNeuronOpacity}
          viewerFeatures={viewerFeatures}
          locked={locked}
        />
      ) : (
        <EmptyPreviewPane />
      )
    )
    .with(RightPreviewModeDict.Empty, () => <EmptyPreviewPane />)
    .exhaustive();
}
