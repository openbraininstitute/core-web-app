import { Fragment } from 'react';

import {
  type TSchemaMappingConfiguration,
  unionVariantDefaults,
} from '@/features/scan-config/components/hooks/schema';
import {
  CloseFormButton,
  ResetBlockSelectionButton,
} from '@/features/scan-config/components/shared/form-header-buttons';
import { renderMathInText } from '@/features/scan-config/components/shared/render-math-in-text';
import Block from '@/features/scan-config/components/ui-blocks/block';
import { BlockTypePill } from '@/features/scan-config/components/ui-blocks/block-type-pill';
import { OTHER_BLOCK_TYPE_GROUP } from '@/features/scan-config/constants';
import {
  groupBlockTypes,
  isBlockTypeUsable,
  showsBlockTypeGroupHeadings,
} from '@/features/scan-config/helpers';
import { useShowingDiffs } from '@/features/scan-config/hooks/use-showing-diffs';
import { writeBlock } from '@/features/scan-config/store';
import { isType } from '@/features/scan-config/types';
import {
  BlockScopeProvider,
  useBlockProperty,
  useHasBlock,
  useSetConfig,
} from '@/features/scan-config/use-config-store';

import type {
  ConfigSchema,
  ConfigValue,
  IRootBlockUnion,
  TBlock,
  TSupportedEntitiesForScanConfiguration,
  TSupportedEntityTypesForScanConfiguration,
} from '@/features/scan-config/types';
import type { Nullish } from '@/utils/type';

type Props = {
  schema: ConfigSchema;
  blockUnionSchema: IRootBlockUnion;
  selectedRootElement: string;
  campaignId: string;
  loading: boolean;
  entity: TSupportedEntitiesForScanConfiguration | Nullish;
  schemaMappingConfig: TSchemaMappingConfiguration | undefined;
  entityType: TSupportedEntityTypesForScanConfiguration;
  errorPathPrefix?: string;
  /** Folds the form column away. */
  onClose?: () => void;
};

function getDiscriminatorProperty(schema: IRootBlockUnion): string {
  if (!schema.discriminator) return 'type';
  if (typeof schema.discriminator === 'string') return schema.discriminator;
  return schema.discriminator.propertyName ?? 'type';
}

export default function BlockUnion({
  schema,
  blockUnionSchema,
  selectedRootElement,
  campaignId,
  loading,
  entity,
  schemaMappingConfig,
  errorPathPrefix,
  onClose,
}: Props) {
  const discriminatorProp = getDiscriminatorProperty(blockUnionSchema);
  const showingDiffs = useShowingDiffs();

  // Get current selected type from config
  const setConfig = useSetConfig();
  const setCurrentConfig = (next: ConfigValue) =>
    setConfig((config) => writeBlock(config, selectedRootElement, undefined, next));
  const hasBlock = useHasBlock(selectedRootElement);
  const discriminator = useBlockProperty(selectedRootElement, undefined, discriminatorProp);
  const selectedType = typeof discriminator === 'string' ? discriminator : undefined;

  // Find the matching variant schema based on the current type
  const selectedBlockSchema: TBlock | undefined = blockUnionSchema.oneOf.find((o: TBlock) => {
    const typeProp = o.properties?.[discriminatorProp];
    return typeProp && isType(typeProp) && typeProp.const === selectedType;
  });

  // If a variant is selected and we have an atom, show the form
  if (selectedBlockSchema && hasBlock) {
    return (
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <div className="text-lg text-gray-500">{renderMathInText(selectedBlockSchema.title)}</div>
          <div className="flex shrink-0 items-center">
            {/* a dustbin, not an ×: it throws the pick away, where the × only folds the form */}
            {!campaignId && !loading && (
              <ResetBlockSelectionButton onReset={() => setCurrentConfig({})} />
            )}
            {onClose && <CloseFormButton onClose={onClose} />}
          </div>
        </div>
        <BlockScopeProvider rootElement={selectedRootElement}>
          <Block
            hideTitle
            schema={schema}
            key={`${selectedRootElement}_${selectedType}`}
            disabled={!!campaignId || loading || showingDiffs}
            blockSchema={selectedBlockSchema}
            entity={entity}
            schemaMappingConfig={schemaMappingConfig}
            errorPathPrefix={errorPathPrefix}
          />
        </BlockScopeProvider>
      </div>
    );
  }

  // Hide variant picker during diff mode
  if (showingDiffs) {
    return null;
  }

  const variantGroups = groupBlockTypes(
    blockUnionSchema.oneOf.filter((o) => isBlockTypeUsable(o, schemaMappingConfig?.usability))
  );
  const showGroupHeadings = showsBlockTypeGroupHeadings(variantGroups);

  return (
    <div
      className="flex flex-col items-center gap-2"
      data-scan-config-block={blockUnionSchema.ui_element}
    >
      {onClose && (
        <div className="-mb-3 flex w-full justify-end">
          <CloseFormButton onClose={onClose} />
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
            const typeProp = o.properties?.[discriminatorProp];
            const variantId = typeProp && isType(typeProp) ? typeProp.const : undefined;
            return (
              <BlockTypePill
                key={variantId ?? o.title}
                block={o}
                onClick={() => setCurrentConfig(unionVariantDefaults(o))}
                testId={`scan-config-variant-${variantId ?? o.title}`}
                itemAttribute={`${blockUnionSchema.ui_element}_item`}
              />
            );
          })}
        </Fragment>
      ))}
    </div>
  );
}
