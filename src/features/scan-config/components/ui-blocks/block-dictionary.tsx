import { useAtomValue } from 'jotai';
import { Fragment, useState } from 'react';

import { useFlag } from '@/features/feature-flags';
import { electrodeOverlaysFlag } from '@/features/feature-flags/flags';
import { createEntry } from '@/features/scan-config/commands';
import { buildBlockDefaults } from '@/features/scan-config/components/hooks/block-defaults';
import { circuitSceneAnchorAtom } from '@/features/scan-config/components/model-preview/circuit-scene-anchor';
import {
  ELECTRODE_LOCATIONS_CONFIG_KEY,
  seedElectrodeInitialOrigin,
} from '@/features/scan-config/components/model-preview/electrode-locations-overlay';
import {
  CloseFormButton,
  InfoToggleButton,
} from '@/features/scan-config/components/shared/form-header-buttons';
import Block from '@/features/scan-config/components/ui-blocks/block';
import { BlockTypePill } from '@/features/scan-config/components/ui-blocks/block-type-pill';
import { ScanValueSelectorProvider } from '@/features/scan-config/components/ui-elements/parameter-sweep';
import { isPlainObject } from '@/features/scan-config/components/utils';
import { OTHER_BLOCK_TYPE_GROUP } from '@/features/scan-config/constants';
import {
  groupBlockTypes,
  isBlockTypeUsable,
  showsBlockTypeGroupHeadings,
} from '@/features/scan-config/helpers';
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
import { cn } from '@/utils/css-class';

import type { TSchemaMappingConfiguration } from '@/features/scan-config/components/hooks/schema';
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
  const electrodeOverlaysEnabled = useFlag(electrodeOverlaysFlag.key);
  const [descriptionOpen, setDescriptionOpen] = useState(false);
  const getConfig = useGetConfig();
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
    const offersScanValueSelection =
      electrodeOverlaysEnabled && selectedRootElement === ELECTRODE_LOCATIONS_CONFIG_KEY;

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

    return offersScanValueSelection ? (
      <ScanValueSelectorProvider blockName={selectedEntry}>{block}</ScanValueSelectorProvider>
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

  const variantGroups = groupBlockTypes(
    blockDictionarySchema.additionalProperties.oneOf.filter((o) =>
      isBlockTypeUsable(o, schemaMappingConfig?.usability)
    )
  );

  const showGroupHeadings = showsBlockTypeGroupHeadings(variantGroups);

  const addBlock = (o: TBlock) => {
    if (isRootBlock(schema, selectedRootElement)) return;
    if (onNewBlockClick) onNewBlockClick();

    const initial = buildBlockDefaults(o);

    // Seed origin at the loaded circuit centre rather than the schema default
    // (0,0,0), which can sit millimetres away from the circuit.
    //
    // Deliberately NOT gated on `electrodeOverlaysEnabled`: that flag governs the
    // interactive overlays in the viewer, while this writes the persisted origin.
    // Tying the two meant every array built where the flag is off — it defaults
    // off outside local/preview — was stored at (0,0,0), and those are exactly the
    // deployments where the drag-in-3D path is unavailable and the typed inputs
    // are the only way in.
    const seededInitial =
      selectedRootElement === ELECTRODE_LOCATIONS_CONFIG_KEY
        ? (seedElectrodeInitialOrigin(initial, circuitSceneAnchor) as Record<string, ConfigValue>)
        : initial;

    const latest = getConfig();
    if (!isPlainObject(latest[selectedRootElement])) return;

    const created = createEntry(latest, schema, {
      dictionary: selectedRootElement,
      block: seededInitial,
      variant: o,
    });
    setSelectedEntry(created.name);
    setConfig(created.config);
  };

  return (
    <div
      className="flex flex-col items-center gap-2"
      data-scan-config-block={blockDictionarySchema.ui_element}
    >
      <div className="sticky -top-3 z-10 -mx-3 -mt-3 self-stretch bg-white px-3 pt-3 pb-2">
        <div className="flex h-5 items-center justify-between gap-2">
          <h3 className="text-primary-9 text-lg leading-5 font-bold">
            {blockDictionarySchema.add_new_title ??
              `Add new ${blockDictionarySchema.singular_name}...`}
          </h3>
          <div className="flex shrink-0 items-center">
            {blockDictionarySchema.add_new_description && (
              <InfoToggleButton
                open={descriptionOpen}
                onToggle={() => setDescriptionOpen((open) => !open)}
              />
            )}
            {onClose && <CloseFormButton onClose={onClose} />}
          </div>
        </div>
      </div>
      {blockDictionarySchema.add_new_description && (
        <div
          className={cn(
            'grid self-stretch transition-[grid-template-rows] duration-300 ease-out',
            descriptionOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
          )}
        >
          <div className="overflow-hidden">
            <MarkdownDescription className="text-primary-9 pb-2 text-sm">
              {blockDictionarySchema.add_new_description}
            </MarkdownDescription>
          </div>
        </div>
      )}
      {variantGroups.map((group) => (
        <Fragment key={group.name ?? ''}>
          {showGroupHeadings && (
            <h4
              data-testid="scan-config-block-type-group"
              className="text-neutral-4 self-stretch pt-2 text-xs font-bold uppercase"
            >
              {group.name ?? OTHER_BLOCK_TYPE_GROUP}
            </h4>
          )}
          {group.blocks.map((o) => {
            return (
              <BlockTypePill
                key={o.properties?.type.const ?? o.title}
                block={o}
                onClick={() => addBlock(o)}
                testId={`scan-config-variant-${o.properties?.type.const ?? o.title}`}
                itemAttribute={`${blockDictionarySchema.ui_element}_item`}
              />
            );
          })}
        </Fragment>
      ))}
      {/* Fades the cards out at the column's foot; at the list's end it lies under the last one. */}
      <div
        aria-hidden
        className="pointer-events-none sticky -bottom-3 z-10 -mx-3 -mt-2 -mb-3 h-10 shrink-0 self-stretch bg-linear-to-t from-white to-transparent"
      />
    </div>
  );
}
