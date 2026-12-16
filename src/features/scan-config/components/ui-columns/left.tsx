import { useAtom, useSetAtom } from 'jotai';
import { useEffect } from 'react';

import { RootElement } from '@/features/scan-config/components/root-element';
import { useConfigUpdateFlashes } from '@/features/scan-config/hooks/use-config-update-flashes';
import {
  type ConfigSchema,
  isRootBlockElement,
  type TScanConfigActivity,
} from '@/features/scan-config/types';
import { useAIConfig } from '@/services/ai-agent';
import {
  expandedRootElementsAtom,
  pendingRestoreConfigAtom,
  restorePreviewActiveAtom,
} from '@/state/config-highlights';

import { EditWithChatButton } from '../edit-with-chat-button';
import GenerateConfigButton from '../generate-config-button';
import GenerateNewCampaignButton from '../generate-new-campaign-button';
import { ScanTypePanel } from '../scan-mode/panel';

import type { Config, IScanDimension, TRootBlockElement } from '@/features/scan-config/types';
import type { TScanConfigWorkflowI18n } from '@/features/scan-config/workflow/types';

export default function Left({
  schema,
  selectedRootElement,
  setSelectedRootElement,
  setConfig,
  campaignId,
  singleScanId,
  loading,
  selectedEntry,
  setSelectedEntry,
  setEditing,
  readOnly,
  newKey,
  setNewKey,
  isEditingKey,
  setIsEditingKey,
  activity,
  aiEnabled,
  selectedMechanismsTab,
  setSelectedMechanismsTab,
  formShown,
  i18n,
  blockReason,
}: {
  schema: ConfigSchema;
  selectedRootElement: string;
  setSelectedRootElement: (rootElement: string) => void;
  setConfig: (newConfig: Config) => void;
  campaignId: string;
  /** a specific single-coordinate config to duplicate from instead of the campaign itself */
  singleScanId?: string;
  loading: boolean;
  selectedEntry: string;
  setSelectedEntry: (selectedEntry: string) => void;
  setEditing: React.Dispatch<React.SetStateAction<boolean>>;
  readOnly?: boolean;
  newKey: string;
  setNewKey: (k: string) => void;
  isEditingKey: boolean;
  setIsEditingKey: (k: boolean) => void;
  activity: TScanConfigActivity;
  aiEnabled?: boolean;
  selectedMechanismsTab: string;
  setSelectedMechanismsTab: (tab: string) => void;
  /** Whether the form column is showing a form: a second click on its block then puts it away. */
  formShown?: boolean;
  i18n?: TScanConfigWorkflowI18n;
  /** Why the entity's lifecycle status keeps it out of new campaigns. */
  blockReason?: string;
}) {
  const { aiConfig, setAiConfig } = useAIConfig();
  const [pendingRestoreConfig, setPendingRestoreConfig] = useAtom(pendingRestoreConfigAtom);
  const [restorePreviewActive] = useAtom(restorePreviewActiveAtom);
  const setExpandedRootElements = useSetAtom(expandedRootElementsAtom);

  const showDimension = (dimension: IScanDimension) => {
    setExpandedRootElements((previous) => new Set(previous).add(dimension.root));
    setSelectedRootElement(dimension.root);
    setSelectedEntry(dimension.entry);
    setEditing(true);
  };

  // Compute flash animations from config updates (replaces per-RootElement CustomEvent listeners)
  useConfigUpdateFlashes();

  // Auto-apply AI-generated configuration changes when available
  // Skip when a restore preview is active — the config overlay is for display only.
  useEffect(() => {
    if (restorePreviewActive) return;
    if (aiConfig && !campaignId) {
      setConfig(aiConfig);
      setAiConfig({});
    }
  }, [aiConfig, campaignId, setConfig, setAiConfig, restorePreviewActive]);

  // Apply confirmed restore config to live atoms
  useEffect(() => {
    if (pendingRestoreConfig) {
      setConfig(pendingRestoreConfig);
      setPendingRestoreConfig(null);
    }
  }, [pendingRestoreConfig, setConfig, setPendingRestoreConfig]);

  return (
    <div
      id="scan-config-controls-left"
      data-testid="scan-config-controls-left"
      className="flex h-full min-h-0 flex-col"
    >
      <div className="no-scrollbar flex min-h-0 flex-1 flex-col items-center gap-5 overflow-y-auto overflow-x-hidden px-2 pb-5">
        {schema.group_order.map((group, groupIndex) => {
          return (
            <div key={group} className="w-full flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <h4 className="self-start text-xs font-bold text-[oklch(0.704_0.04_256.788)] uppercase">
                  {group}
                </h4>
                {groupIndex === 0 && aiEnabled && <EditWithChatButton />}
              </div>
              {schema.properties &&
                Object.entries(schema.properties)
                  .filter(
                    (entry): entry is [string, TRootBlockElement] =>
                      isRootBlockElement(entry[1]) &&
                      'group' in entry[1] &&
                      entry[1].group === group &&
                      // schema-driven hide: skip root elements flagged `ui_hidden`
                      !('ui_hidden' in entry[1] && entry[1].ui_hidden)
                  )
                  .sort(([_, a], [__, b]) => a.group_order - b.group_order)
                  .map(([k, rootElementSchema]) => (
                    <RootElement
                      key={k}
                      rootElement={k}
                      schema={schema}
                      rootElementSchema={rootElementSchema}
                      selectedRootElement={selectedRootElement}
                      setSelectedRootElement={setSelectedRootElement}
                      campaignId={campaignId}
                      loading={loading}
                      selectedEntry={selectedEntry}
                      setSelectedEntry={setSelectedEntry}
                      setEditing={setEditing}
                      readOnly={readOnly}
                      newKey={newKey}
                      setNewKey={setNewKey}
                      isEditingKey={isEditingKey}
                      setIsEditingKey={setIsEditingKey}
                      selectedMechanismsTab={selectedMechanismsTab}
                      setSelectedMechanismsTab={setSelectedMechanismsTab}
                      formShown={formShown}
                    />
                  ))}
            </div>
          );
        })}
      </div>

      {!readOnly && (
        // Ruled off from the blocks, with room under it for its shadow, its foot level with the
        // preview's boxes.
        <div className="mt-auto w-full border-t border-gray-200 px-2 pt-3 pb-3">
          <ScanTypePanel
            schema={schema}
            disabled={loading || !!campaignId}
            onPick={showDimension}
          />
          <GenerateConfigButton
            loading={loading}
            campaignId={campaignId}
            activity={activity}
            i18n={i18n}
            blockReason={blockReason}
          />
        </div>
      )}

      {readOnly && !!campaignId && (
        <div className="mt-auto w-full border-t border-gray-200 px-2 pt-3 pb-3">
          <ScanTypePanel schema={schema} disabled onPick={showDimension} />
          <GenerateNewCampaignButton
            campaignId={campaignId}
            singleScanId={singleScanId}
            activity={activity}
            i18n={i18n}
            blockReason={blockReason}
          />
        </div>
      )}
    </div>
  );
}
