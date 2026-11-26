import { get } from 'es-toolkit/compat';
import { useAtomValue } from 'jotai';

import { createEntry } from '@/features/scan-config/commands';
import { buildBlockDefaults } from '@/features/scan-config/components/hooks/block-defaults';
import { useTakeAddNewRequest } from '@/features/scan-config/components/hooks/create-entry';
import {
  getBlockUsabilityConfig,
  type TSchemaMappingConfiguration,
} from '@/features/scan-config/components/hooks/schema';
import { circuitSceneAnchorAtom } from '@/features/scan-config/components/model-preview/circuit-scene-anchor';
import {
  ELECTRODE_LOCATIONS_CONFIG_KEY,
  seedElectrodeInitialOrigin,
} from '@/features/scan-config/components/model-preview/electrode-locations-overlay';
import {
  locationScanKey,
  MORPHOLOGY_LOCATIONS_CONFIG_KEY,
} from '@/features/scan-config/components/model-preview/morphology-locations-block';
import { DESCRIPTION_TOOLTIP_CLASS } from '@/features/scan-config/components/shared/box-class';
import { CloseFormButton } from '@/features/scan-config/components/shared/form-header-buttons';
import { renderMathInText } from '@/features/scan-config/components/shared/render-math-in-text';
import Block from '@/features/scan-config/components/ui-blocks/block';
import { CreateSynapseGroup } from '@/features/scan-config/components/ui-blocks/create-synapse-group';
import { ScanValueSelectorProvider } from '@/features/scan-config/components/ui-elements/parameter-sweep';
import { isPlainObject } from '@/features/scan-config/components/utils';
import { resolveScanConfigEditingLocked } from '@/features/scan-config/hooks/use-config-editing-locked';
import { useDiffPreview } from '@/features/scan-config/hooks/use-diff-preview-atom';
import { useShowingDiffs } from '@/features/scan-config/hooks/use-showing-diffs';
import { isRootBlock } from '@/features/scan-config/types';
import {
  BlockScopeProvider,
  useBlockProperty,
  useGetConfig,
  useHasBlock,
  useSetConfig,
} from '@/features/scan-config/use-config-store';
import { useAIConfig } from '@/services/ai-agent';
import { configDiffsAtom } from '@/state/config-highlights';
import { MarkdownDescription } from '@/ui/molecules/markdown-description';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/ui/molecules/tooltip';
import { cn } from '@/utils/css-class';

import type {
  ConfigSchema,
  ConfigValue,
  IBlockDictionary,
  TBlock,
  TSupportedEntitiesForScanConfiguration,
} from '@/features/scan-config/types';
import type { Nullish } from '@/utils/type';

type Props = {
  schema: ConfigSchema;
  blockDictionarySchema: IBlockDictionary;
  selectedRootElement: string;
  selectedEntry: string;
  setSelectedEntry: (entry: string) => void;
  campaignId: string;
  loading: boolean;
  selectedBlockSchema?: TBlock;
  entity: TSupportedEntitiesForScanConfiguration | Nullish;
  onNewBlockClick?: () => void;
  schemaMappingConfig: TSchemaMappingConfiguration | undefined;
  errorPathPrefix?: string;
  /** Folds the form column away. */
  onClose?: () => void;
};

export default function BlockDictionary({
  schema,
  blockDictionarySchema,
  selectedRootElement,
  selectedEntry,
  setSelectedEntry,
  campaignId,
  loading,
  entity,
  onNewBlockClick,
  schemaMappingConfig,
  errorPathPrefix,
  onClose,
}: Props) {
  const { aiConfig, isChatReady } = useAIConfig();
  const diffs = useAtomValue(configDiffsAtom);
  const circuitSceneAnchor = useAtomValue(circuitSceneAnchorAtom);
  const showingDiffs = useShowingDiffs();
  const previewData = useDiffPreview(selectedRootElement, selectedEntry);
  const hasEntry = useHasBlock(selectedRootElement, selectedEntry);
  const selectedBlockLocal = useBlockProperty(selectedRootElement, selectedEntry, 'type');
  const getConfig = useGetConfig();
  const takeAddNewRequest = useTakeAddNewRequest();
  const setConfig = useSetConfig();

  const selectedBlockAI =
    aiConfig &&
    isPlainObject(aiConfig[selectedRootElement]) &&
    isPlainObject(aiConfig[selectedRootElement]?.[selectedEntry])
      ? aiConfig[selectedRootElement][selectedEntry]?.type
      : undefined;

  const selectedBlock = selectedBlockLocal ?? selectedBlockAI;

  const selectedBlockSchema: TBlock | undefined =
    blockDictionarySchema.additionalProperties.oneOf.find(
      (o: TBlock) => o.properties?.type.const === selectedBlock
    );

  // Check if this entry was deleted
  const isDeleted = diffs.some(
    (d) =>
      d.type === 'remove' &&
      d.path.length === 2 &&
      d.path[0] === selectedRootElement &&
      d.path[1] === selectedEntry
  );

  if (selectedBlockSchema && hasEntry) {
    // Electrode sweeps drive a 3D preview that can only draw one coordinate, so
    // their values get per-value eyes; other workflows render sweeps unchanged.
    const offersElectrodeSelection = selectedRootElement === ELECTRODE_LOCATIONS_CONFIG_KEY;
    // Morphology-location previews collapse a swept block to the selected value the same way.
    const offersLocationSelection = selectedRootElement === MORPHOLOGY_LOCATIONS_CONFIG_KEY;
    const offersScanValueSelection = offersElectrodeSelection || offersLocationSelection;

    const block = (
      <BlockScopeProvider
        key={`${selectedRootElement}_${selectedEntry}`}
        rootElement={selectedRootElement}
        entry={selectedEntry}
        preview={previewData}
      >
        <Block
          schema={schema}
          disabled={resolveScanConfigEditingLocked({
            campaignId,
            loading,
            aiConfig,
            isChatReady,
            showingDiffs,
          })}
          blockSchema={selectedBlockSchema}
          entity={entity}
          schemaMappingConfig={schemaMappingConfig}
          rootElement={selectedRootElement}
          selectedEntry={selectedEntry}
          errorPathPrefix={errorPathPrefix}
          onClose={onClose}
        />
      </BlockScopeProvider>
    );

    const withAction = offersLocationSelection ? (
      <>
        {block}
        <CreateSynapseGroup
          schema={schema}
          entry={selectedEntry}
          disabled={resolveScanConfigEditingLocked({
            campaignId,
            loading,
            aiConfig,
            isChatReady,
            showingDiffs,
          })}
        />
      </>
    ) : (
      block
    );

    return offersScanValueSelection ? (
      <ScanValueSelectorProvider
        blockName={offersLocationSelection ? locationScanKey(selectedEntry) : selectedEntry}
      >
        {withAction}
      </ScanValueSelectorProvider>
    ) : (
      block
    );
  }

  // Show deleted message if entry was deleted
  if (isDeleted && selectedEntry) {
    return (
      <div className="flex items-center justify-center min-h-[50vh] p-8">
        <div className="text-center max-w-md">
          <p className="text-gray-500 text-xl">
            <span className="font-semibold">{selectedEntry}</span> has been deleted
          </p>
        </div>
      </div>
    );
  }

  // Hide block type picker during diff mode
  if (showingDiffs) {
    return null;
  }

  return (
    <div
      className="flex flex-col items-center gap-2"
      data-scan-config-block={blockDictionarySchema.ui_element}
    >
      <div className="sticky -top-3 z-10 -mx-3 -mt-3 self-stretch bg-white px-3 pt-3 pb-2">
        <div className="flex h-5 items-center justify-between gap-2">
          <h3 className="text-primary-9 text-lg leading-5 font-bold">Add new...</h3>
          {onClose && <CloseFormButton onClose={onClose} />}
        </div>
      </div>
      {blockDictionarySchema.additionalProperties.oneOf.map((o) => {
        const usability = getBlockUsabilityConfig({ block: o });
        let disable = false,
          message: string | undefined;

        if (
          usability.isDependent &&
          usability.property &&
          !get(schemaMappingConfig?.usability, usability.property)
        ) {
          disable = true;
          message = usability.error_message;
        }

        return (
          <Tooltip key={o.title}>
            <TooltipTrigger asChild>
              <button
                key={o.title}
                data-testid={`scan-config-variant-${o.properties?.type.const ?? o.title}`}
                type="button"
                disabled={disable}
                className={cn(
                  'min-h-25 w-full cursor-pointer rounded-2xl bg-white p-5 text-left drop-shadow transition-[filter] hover:drop-shadow-md',
                  { 'cursor-not-allowed opacity-50': disable }
                )}
                onClick={() => {
                  if (isRootBlock(schema, selectedRootElement)) return;
                  if (onNewBlockClick) onNewBlockClick();

                  const initial = buildBlockDefaults(o);

                  // Seed origin at the loaded circuit centre rather than the schema default
                  // (0,0,0), which can sit millimetres away from the circuit.
                  const seededInitial =
                    selectedRootElement === ELECTRODE_LOCATIONS_CONFIG_KEY
                      ? (seedElectrodeInitialOrigin(initial, circuitSceneAnchor) as Record<
                          string,
                          ConfigValue
                        >)
                      : initial;

                  const latest = getConfig();
                  if (!isPlainObject(latest[selectedRootElement])) return;

                  const created = createEntry(latest, schema, {
                    dictionary: selectedRootElement,
                    block: seededInitial,
                    variant: o,
                  });
                  setConfig(created.config);
                  // A reference field that asked for this block points at it now, though its
                  // form has closed (the picker took its place).
                  takeAddNewRequest?.(selectedRootElement)?.onCreated(
                    created.name,
                    (
                      created.config[selectedRootElement] as Record<string, Record<string, unknown>>
                    )[created.name]
                  );
                  setSelectedEntry(created.name);
                }}
                data-scan-config-block-element-item={`${blockDictionarySchema.ui_element}_item`}
              >
                <span className="text-primary-9 block text-lg font-bold">
                  {renderMathInText(o.title)}
                </span>
                <MarkdownDescription className="mt-3">{o.description}</MarkdownDescription>
              </button>
            </TooltipTrigger>
            {disable && (
              <TooltipContent
                avoidCollisions
                hideWhenDetached
                align="center"
                side="right"
                showArrow={false}
                className={DESCRIPTION_TOOLTIP_CLASS}
              >
                {message}
              </TooltipContent>
            )}
          </Tooltip>
        );
      })}
      {/* Fades the cards out at the column's foot; at the list's end it lies under the last one. */}
      <div
        aria-hidden
        className="pointer-events-none sticky -bottom-3 z-10 -mx-3 -mt-2 -mb-3 h-10 shrink-0 self-stretch bg-linear-to-t from-white to-transparent"
      />
    </div>
  );
}
