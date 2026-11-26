'use client';

import { useSetAtom } from 'jotai';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { diffBarDataAtom } from '@/features/ai-assistant/chat/use-last-message-diff-bar';
import { showRestoreAtom } from '@/features/ai-assistant/message-item/collapsible-message/collapsible-message';
import { useScanConfigWorkflowEditorField } from '@/features/scan-config/bridge/editor-context';
import { useSetScanConfigEntityPreview } from '@/features/scan-config/bridge/entity-preview';
import { createEntry as createEntryCommand } from '@/features/scan-config/commands';
import {
  reportInvalidConfig,
  useInitialConfigErrors,
} from '@/features/scan-config/components/hooks';
import { useConfigStoreSetup } from '@/features/scan-config/components/hooks/schema';
import { clearScanValueSelectionAtom } from '@/features/scan-config/components/model-preview/electrode-locations-overlay';
import { withoutEmptyRegions } from '@/features/scan-config/components/ui-blocks/emodel-optimisation/mechanism-regions';
import {
  configurationUnavailableReason,
  hasCampaignTabs,
  resolveScanConfigTab,
  ScanConfigCampaignOriginActionDict,
  toScanConfigForm,
} from '@/features/scan-config/helpers';
import { useScanConfigEditingLocked } from '@/features/scan-config/hooks/use-config-editing-locked';
import { useScanConfigTab } from '@/features/scan-config/hooks/use-scan-config-tab';
import {
  EModelOptimisationMechanismsTabs,
  isRootBlockElement,
  isType,
  ScanConfigActivity,
  ScanConfigDefaultTab,
  ScanConfigTabs,
  ScanConfigUIElementDict,
} from '@/features/scan-config/types';
import { usePrevious } from '@/hooks/hooks';
import { clearDiffStateAtom, expandedRootElementsAtom } from '@/state/config-highlights';

import { useFormRevealed } from './use-form-revealed';

import type {
  AddNewEntry,
  TakeAddNewRequest,
} from '@/features/scan-config/components/hooks/create-entry';
import type { ConfigValue } from '@/features/scan-config/types';
import type { ScanConfigTemplateProps } from './types';

/**
 * All the state, derived values and handlers the scan-config template needs,
 * independent of how the columns are laid out. Both the default template and
 * the bespoke e-model-optimisation template consume this so the two layouts
 * stay in sync on everything except their column arrangement.
 */
export function useScanConfigTemplate({
  entity,
  origin,
  initialConfig: loadedConfig,
  defaultTab = ScanConfigDefaultTab,
  readOnly,
  activity = ScanConfigActivity.Simulate,
  schema,
  schemaName,
  campaignOriginAction,
  workflowSessionSelection,
  resolveSessionFromIdType,
  seed,
  hideTabs,
  resultsTab,
}: ScanConfigTemplateProps) {
  const [urlTab, setTab] = useScanConfigTab(activity, defaultTab, resultsTab);
  const firstRoot = Object.entries(schema.properties).find(([, spec]) =>
    isRootBlockElement(spec)
  )?.[0];
  const [selectedRootElement, setSelectedRootElement] = useState(firstRoot ?? '');
  const [editing, setEditing] = useState(true);
  const [selectedEntry, setSelectedEntry] = useState('');
  const [formRevealed, setFormRevealed] = useFormRevealed(selectedRootElement, selectedEntry);
  // selected inner mechanisms tab when the root element is `emodel_optimisation_parameters`
  const [selectedMechanismsTab, setSelectedMechanismsTab] = useState<string>(
    EModelOptimisationMechanismsTabs.MechanismSelection
  );
  // selected Region Assignment section-list choice (`name`) driving the adjacent
  // ion-channel-models panel; empty when no card is selected
  const [selectedRegionChoice, setSelectedRegionChoice] = useState('');
  // selected model (`id_str`) within a region on the Parameters Selection tab, driving the
  // third detail drawer; empty when no model is selected
  const [selectedRegionModel, setSelectedRegionModel] = useState('');

  const [loading, setLoading] = useState(false);
  const isDuplicate = campaignOriginAction === ScanConfigCampaignOriginActionDict.Duplicate;
  const [campaignId, setCampaignId] = useState(isDuplicate ? '' : (origin ?? ''));
  const [isEditingKey, setIsEditingKey] = useState(false);
  const [newKey, setNewKey] = useState('');
  // memoized: useConfig re-applies the initial config whenever its identity changes
  const initialConfig = useMemo(
    () => loadedConfig && withoutEmptyRegions(toScanConfigForm(loadedConfig, schema), schema),
    [loadedConfig, schema]
  );
  const initialConfigErrors = useInitialConfigErrors({ initialConfig, schema });
  // the campaign the config was saved under: a duplicate's own id is still ''
  const savedUnder = origin ?? '';
  useEffect(() => {
    if (initialConfigErrors && loadedConfig) {
      reportInvalidConfig(loadedConfig, initialConfigErrors, {
        schema,
        campaignId: savedUnder,
        schemaName,
      });
    }
  }, [initialConfigErrors, loadedConfig, schema, savedUnder, schemaName]);
  if (
    initialConfigErrors &&
    loadedConfig &&
    !hasCampaignTabs({ campaignId, hideTabs: Boolean(hideTabs) })
  ) {
    // an effect never commits on a render that throws, so report here too (once per config)
    reportInvalidConfig(loadedConfig, initialConfigErrors, {
      schema,
      campaignId: savedUnder,
      schemaName,
    });
    throw new Error('Invalid campaign configuration', { cause: initialConfigErrors });
  }
  const configStore = useConfigStoreSetup({
    schema,
    initialConfig,
    model: entity,
    origin,
    workflowSessionSelection,
    resolveFromIdType: resolveSessionFromIdType,
    seed,
  });
  const setConfig = configStore.set;
  const editingLocked = useScanConfigEditingLocked({
    campaignId,
    loading,
    readOnly,
  });
  const setExpandedRootElements = useSetAtom(expandedRootElementsAtom);

  // As picking the block in the list does: its dictionary opens, and its form shows. The config is untouched.
  const openBlock = useCallback(
    (rootElement: string, entry: string) => {
      setExpandedRootElements((previous) => new Set(previous).add(rootElement));
      setSelectedRootElement(rootElement);
      setSelectedEntry(entry);
      setEditing(true);
      setIsEditingKey(false);
      setNewKey('');
      // The form reveals only when the selection changes, so a block that is selected already, but folded, needs this.
      setFormRevealed(true);
    },
    [setExpandedRootElements, setFormRevealed]
  );

  const createEntry = useCallback(
    (rootElement: string, block: Record<string, unknown>) => {
      const created = createEntryCommand(configStore.getSnapshot(), schema, {
        dictionary: rootElement,
        block: block as ConfigValue,
      });
      const entry = created.name;
      setConfig(created.config);

      // Selecting alone only highlights the tab; the form opens on `editing`.
      setExpandedRootElements((previous) => new Set(previous).add(rootElement));
      setSelectedRootElement(rootElement);
      setSelectedEntry(entry);
      setEditing(true);
      setIsEditingKey(false);
      setNewKey('');
    },
    [configStore, schema, setConfig, setExpandedRootElements]
  );

  // A reference field that asked to add the block it points to: the dictionary whose picker is
  // open and what to do with the block once a variant is picked. Kept in a ref (nothing renders
  // from it), taken by the picker when it creates the block, and dropped as soon as the form
  // is no longer on that picker.
  const addNewRequest = useRef<{
    rootElement: string;
    onCreated: (entry: string, block: Record<string, unknown>) => void;
  } | null>(null);

  // As the dictionary's "+": the variant picker opens in the form.
  const addNewEntry = useCallback<AddNewEntry>(
    (rootElement, onCreated) => {
      addNewRequest.current = { rootElement, onCreated };
      setExpandedRootElements((previous) => new Set(previous).add(rootElement));
      setSelectedRootElement(rootElement);
      setSelectedEntry('');
      setEditing(true);
      setIsEditingKey(false);
      setNewKey('');
      setFormRevealed(true);
    },
    [setExpandedRootElements, setFormRevealed]
  );

  // Handed to the picker, which calls it right after it creates a block.
  const takeAddNewRequest = useCallback<TakeAddNewRequest>((rootElement) => {
    const request = addNewRequest.current;
    if (request?.rootElement !== rootElement) return null;
    addNewRequest.current = null;
    return request;
  }, []);

  useEffect(() => {
    const request = addNewRequest.current;
    if (
      request &&
      !(editing && selectedRootElement === request.rootElement && selectedEntry === '')
    )
      addNewRequest.current = null;
  }, [editing, selectedEntry, selectedRootElement]);

  const selectedRoot = schema.properties[selectedRootElement];
  const selectedSchema =
    selectedRoot && isRootBlockElement(selectedRoot) ? selectedRoot : undefined;
  const previousCampaignId = usePrevious(campaignId);
  const isCampaignIdChanged = previousCampaignId !== campaignId;

  const clearDiffState = useSetAtom(clearDiffStateAtom);
  const clearScanValueSelection = useSetAtom(clearScanValueSelectionAtom);
  const previousSchemaName = usePrevious(schemaName);

  const setDiffBarData = useSetAtom(diffBarDataAtom);
  const setShowRestore = useSetAtom(showRestoreAtom);

  useEffect(() => {
    // reset the global sidebar expansion/highlight state back to its idle default ("Info")
    clearDiffState();
    // guard the no-remount case (shared configure route, schema unchanged between workflows)
    if (previousSchemaName !== undefined && previousSchemaName !== schemaName) {
      setTab(defaultTab);
      setSelectedRootElement(firstRoot ?? '');
      setSelectedMechanismsTab(EModelOptimisationMechanismsTabs.MechanismSelection);
      setSelectedRegionChoice('');
      setSelectedRegionModel('');
      // Selections live in module state that outlives the route and are keyed
      // by block name, which repeats across workflows. Drop them so the next
      // workflow starts on each sweep's first value.
      clearScanValueSelection();
    }
  }, [
    schemaName,
    clearDiffState,
    clearScanValueSelection,
    previousSchemaName,
    defaultTab,
    firstRoot,
    setTab,
  ]);

  useEffect(
    () => () => {
      setDiffBarData(null);
      setShowRestore(false);
    },
    [setDiffBarData, setShowRestore]
  );

  // Changing the region choice must drop any model selected under the previous region, so the
  // third (detail) drawer doesn't linger with a stale model when a new region opens.
  const selectRegionChoice = useCallback((choice: string) => {
    setSelectedRegionChoice(choice);
    setSelectedRegionModel('');
  }, []);

  // without the tab strip only the configuration can be shown, whatever `?tab=` says
  const unavailableReason = configurationUnavailableReason({
    invalid: Boolean(initialConfigErrors),
    missing: !loadedConfig && Boolean(readOnly),
  });
  const tab = resolveScanConfigTab(
    urlTab,
    activity,
    hasCampaignTabs({ campaignId, hideTabs: Boolean(hideTabs) }),
    unavailableReason !== null,
    resultsTab
  );
  const isConfigurationTab = tab.id === ScanConfigTabs[activity].configuration;

  // a mini detail view belongs to the tab it was opened from; switching any tab closes it, except
  // in workflows that pin the preview to an entity of the config
  const setEntityPreview = useSetScanConfigEntityPreview();
  const pinsPreview = !!useScanConfigWorkflowEditorField()?.configureBinding?.pinEntityPreview;
  // biome-ignore lint/correctness/useExhaustiveDependencies: the tabs are the triggers, not inputs
  useEffect(() => {
    if (!pinsPreview) setEntityPreview(null);
  }, [selectedRootElement, selectedMechanismsTab, tab.id, pinsPreview, setEntityPreview]);

  // The `emodel_optimisation_parameters` root element gets a bespoke layout: no
  // preview column, and the middle panel spans the freed space split into
  // sub-columns. Everything else keeps the default three-column layout.
  const isEModelOptimisationParameters =
    selectedSchema !== undefined &&
    !isType(selectedSchema) &&
    selectedSchema.ui_element === ScanConfigUIElementDict.EModelOptimisationParameters;

  return {
    tab,
    setTab,
    selectedRootElement,
    setSelectedRootElement,
    editing,
    setEditing,
    selectedEntry,
    setSelectedEntry,
    formRevealed,
    setFormRevealed,
    selectedMechanismsTab,
    setSelectedMechanismsTab,
    selectedRegionChoice,
    // exposed as `setSelectedRegionChoice` but also clears the selected model on change
    setSelectedRegionChoice: selectRegionChoice,
    selectedRegionModel,
    setSelectedRegionModel,
    loading,
    setLoading,
    campaignId,
    setCampaignId,
    isEditingKey,
    setIsEditingKey,
    newKey,
    setNewKey,
    initialConfig,
    setConfig,
    configStore,
    editingLocked,
    createEntry,
    openBlock,
    addNewEntry,
    takeAddNewRequest,
    selectedSchema,
    isCampaignIdChanged,
    isConfigurationTab,
    isEModelOptimisationParameters,
    configurationUnavailableReason: unavailableReason,
  };
}

export type ScanConfigTemplateState = ReturnType<typeof useScanConfigTemplate>;
