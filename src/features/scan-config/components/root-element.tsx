import { WarningFilled } from '@ant-design/icons';
import { RiAddLine } from '@remixicon/react';
import { useSetAtom } from 'jotai';
import { useCallback, useEffect, useRef } from 'react';
import { match } from 'ts-pattern';

import { canAddEntry } from '@/features/scan-config/components/add-entry';
import BlockDictionaryEntries from '@/features/scan-config/components/block-dictionary-entries';
import { Chevron, CountBadge, LeftMenuTab } from '@/features/scan-config/components/components';
import { EModelOptimisationMechanismsTabList } from '@/features/scan-config/components/emodel-optimisation-mechanisms-tabs';
import { DESCRIPTION_TOOLTIP_CLASS } from '@/features/scan-config/components/shared/box-class';
import { renderMathInText } from '@/features/scan-config/components/shared/render-math-in-text';
import { hasSectionOverview } from '@/features/scan-config/components/ui-blocks/section-overview';
import { isPlainObject } from '@/features/scan-config/components/utils';
import { useRootElementDiff } from '@/features/scan-config/hooks/use-root-element-diff';
import {
  type Config,
  type ConfigSchema,
  type IBlockDictionary,
  type IBlockSingle,
  type IEModelOptimisationParameters,
  type IRootBlockUnion,
  isRootBlock,
  isSingleBlockElement,
  isType,
  ScanConfigUIElementDict,
  type TBlock,
} from '@/features/scan-config/types';
import {
  useBlockState,
  useConfigErrors,
  useConfigValue,
  useEntrySummaries,
  useHasIssues,
} from '@/features/scan-config/use-config-store';
import { useAIConfig } from '@/services/ai-agent';
import { expandedRootElementsAtom } from '@/state/config-highlights';
import { MarkdownDescription } from '@/ui/molecules/markdown-description';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/ui/molecules/tooltip';
import { cn } from '@/utils/css-class';

import type React from 'react';

import styles from './root-element.module.css';

function scrollParent(element: HTMLElement): HTMLElement | null {
  for (let at = element.parentElement; at; at = at.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(at).overflowY)) return at;
  }
  return null;
}

/** Room left under a dictionary scrolled into view, px. */
const REVEAL_GAP = 8;
/** How long a dictionary is followed as it opens: its 0.3 s unfolding and some slack, ms. */
const REVEAL_FOLLOW = 600;

/** Scrolls the list with a dictionary the user opens, as far as keeps the dictionary's own row. */
function useRevealOnOpen(isExpanded: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const asked = useRef(false);

  useEffect(() => {
    if (!isExpanded || !asked.current) return;
    asked.current = false;
    const element = ref.current;
    const scroller = element && scrollParent(element);
    if (!element || !scroller) return;

    const reveal = () => {
      const view = scroller.getBoundingClientRect();
      const box = element.getBoundingClientRect();
      const hidden = box.bottom + REVEAL_GAP - view.bottom;
      if (hidden > 0) scroller.scrollTop += Math.max(0, Math.min(hidden, box.top - view.top));
    };
    const observer = new ResizeObserver(reveal);
    observer.observe(element);
    const stop = window.setTimeout(() => observer.disconnect(), REVEAL_FOLLOW);
    return () => {
      observer.disconnect();
      window.clearTimeout(stop);
    };
  }, [isExpanded]);

  return {
    ref,
    revealOnOpen: () => {
      asked.current = true;
    },
  };
}

export function RootElement({
  schema,
  rootElement,
  rootElementSchema,
  selectedRootElement,
  setSelectedRootElement,
  campaignId,
  loading,
  selectedEntry,
  setSelectedEntry,
  setEditing,
  readOnly,
  newKey,
  setNewKey,
  isEditingKey,
  setIsEditingKey,
  selectedMechanismsTab,
  setSelectedMechanismsTab,
  formShown = false,
}: {
  schema: ConfigSchema | null; // The global schema
  rootElement: string;
  rootElementSchema:
    | IBlockSingle
    | IBlockDictionary
    | IRootBlockUnion
    | IEModelOptimisationParameters;
  selectedRootElement: string;
  setSelectedRootElement: (configTab: string) => void;
  campaignId: string;
  loading: boolean;
  selectedEntry: string;
  setSelectedEntry: (selectedEntry: string) => void;
  setEditing: React.Dispatch<React.SetStateAction<boolean>>;
  readOnly?: boolean;
  newKey: string;
  setNewKey: (k: string) => void;
  isEditingKey: boolean;
  setIsEditingKey: (k: boolean) => void;
  selectedMechanismsTab: string;
  setSelectedMechanismsTab: (tab: string) => void;
  /** Whether the form column shows a form: a click on the picked block then puts it away. */
  formShown?: boolean;
}) {
  const { isChatReady } = useAIConfig();
  const setExpandedRootElements = useSetAtom(expandedRootElementsAtom);
  const { highlights, hasHighlights, isExpanded, diffClass } = useRootElementDiff(rootElement);
  const { ref, revealOnOpen } = useRevealOnOpen(isExpanded);
  const isSelected = selectedRootElement === rootElement;
  const isBlockDictionary =
    rootElementSchema.ui_element === ScanConfigUIElementDict.BlockDictionary;
  const entries = useEntrySummaries(rootElement);
  const hasSection = useConfigValue(
    useCallback((config: Config) => Boolean(config[rootElement]), [rootElement])
  );
  const hasIssues = useHasIssues(`/${rootElement}`);
  // only a dictionary holds sub-entries; the count is what it currently holds
  const entryCount = isBlockDictionary ? entries.length : null;
  const hasEntries = !!entryCount || hasHighlights;
  // A dictionary with a description shows it as an overview when its name is picked, and only its
  // chevron opens or shuts it, so an open block's form is never replaced by a toggle.
  const showsOverview = hasSectionOverview(rootElementSchema);
  const splitHeader = isBlockDictionary && showsOverview;
  // The block picked is one of this dictionary's own.
  const holdsSelected =
    isSelected && !!selectedEntry && entries.some((entry) => entry.name === selectedEntry);
  const adding = isBlockDictionary && isSelected && !selectedEntry && formShown;
  // lit only while its form shows; a shut dictionary stands in for the block picked in it
  const lit = isBlockDictionary
    ? adding || (holdsSelected && !isExpanded && formShown)
    : isSelected && formShown;

  if (!schema?.properties) return;

  /** Folds the form away and leaves nothing picked. */
  const putAway = () => {
    setSelectedRootElement('');
    setSelectedEntry('');
    setEditing(false);
  };

  const handleEntryClick = (subkey: string) => {
    setSelectedRootElement(rootElement); // Select the parent block
    setSelectedEntry(subkey);
    setEditing(true);
    setIsEditingKey(false);
    setNewKey('');
  };

  const canAdd =
    isBlockDictionary &&
    hasSection &&
    canAddEntry({
      campaignId,
      loading,
      readOnly: !!readOnly,
      isChatReady,
      highlightCount: highlights.length,
    });

  const expand = () => setExpandedRootElements((prev) => new Set(prev).add(rootElement));
  const collapse = () =>
    setExpandedRootElements((prev) => {
      const next = new Set(prev);
      next.delete(rootElement);
      return next;
    });

  const handleAddClick = () => {
    if (!isExpanded) revealOnOpen();
    expand();
    handleEntryClick('');
  };

  const toggleDictionary = () =>
    match({ adding, empty: canAdd && !hasEntries, isExpanded })
      .with({ adding: true }, () => {
        putAway();
        collapse();
      })
      .with({ empty: true }, handleAddClick)
      .with({ isExpanded: true }, () => {
        if (isSelected) putAway();
        collapse();
      })
      .otherwise(() => {
        revealOnOpen();
        expand();
      });

  return (
    <div ref={ref} className="w-full flex flex-col gap-0.5">
      <div className="relative">
        <Tooltip>
          <TooltipTrigger asChild>
            <span>
              <LeftMenuTab
                tab={rootElement}
                testId={`scan-config-root-element-${rootElement}`}
                selectedTab={selectedRootElement}
                selected={lit}
                onClick={() => {
                  // emodel_optimisation_parameters: always expanded, keeps its inner tab
                  if (
                    rootElementSchema.ui_element ===
                    ScanConfigUIElementDict.EModelOptimisationParameters
                  ) {
                    setSelectedRootElement(rootElement);
                    setSelectedEntry('');
                    setEditing(true);
                    return;
                  }

                  const isDictionary =
                    !isRootBlock(schema, rootElement) &&
                    rootElementSchema.ui_element !== ScanConfigUIElementDict.BlockUnion;

                  if (isDictionary) {
                    if (splitHeader) {
                      setSelectedRootElement(rootElement);
                      setSelectedEntry('');
                      setEditing(false);
                      return;
                    }
                    toggleDictionary();
                    return;
                  }

                  if (isSelected && formShown) {
                    putAway();
                    return;
                  }

                  expand();
                  setSelectedRootElement(rootElement);
                  setSelectedEntry('');

                  if (
                    isSingleBlockElement(rootElementSchema) ||
                    rootElementSchema.ui_element === ScanConfigUIElementDict.BlockUnion
                  )
                    setEditing(true);
                  else setEditing(false);
                }}
                extraClass={cn(
                  'w-full flex text-left justify-between min-h-[50px] items-center drop-shadow ml-0.5',
                  styles.rootBase,
                  diffClass
                )}
                style={undefined}
              >
                <span className="flex items-center gap-2 wrap-break-word min-w-0">
                  <SelectedUnionVariantLabel
                    rootElementSchema={rootElementSchema}
                    rootElement={rootElement}
                    fallbackTitle={schema.properties?.[rootElement]?.title}
                  />
                </span>
                <div className="flex items-center gap-3">
                  {/* A warning where the block has a problem; one that is fine needs no tick. */}
                  {hasIssues && <WarningFilled className="text-yellow-400!" />}

                  {entryCount ? <CountBadge count={entryCount} selected={lit} /> : null}

                  {!isBlockDictionary && !isSingleBlockElement(rootElementSchema) && (
                    <Chevron
                      // The e-model's is never shut.
                      rotate={
                        rootElementSchema.ui_element ===
                        ScanConfigUIElementDict.EModelOptimisationParameters
                          ? 90
                          : 0
                      }
                    />
                  )}

                  {/* room for the chevron and the + drawn over the row's right end */}
                  {splitHeader && <span aria-hidden className="size-6 shrink-0" />}
                  {canAdd && <span aria-hidden className="size-6 shrink-0" />}
                </div>
              </LeftMenuTab>
            </span>
          </TooltipTrigger>
          {!showsOverview && (
            <TooltipContent
              avoidCollisions
              hideWhenDetached
              align="center"
              side="right"
              showArrow={false}
              className={DESCRIPTION_TOOLTIP_CLASS}
            >
              <MarkdownDescription>{rootElementSchema.description}</MarkdownDescription>
            </TooltipContent>
          )}
        </Tooltip>
        {splitHeader && (
          // A sibling of the tab: a button cannot sit inside another button.
          <button
            type="button"
            data-testid={`scan-config-root-element-toggle-${rootElement}`}
            aria-expanded={isExpanded}
            aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${schema.properties?.[rootElement]?.title ?? rootElement}`}
            className={cn(
              'absolute inset-y-0 my-auto flex size-6 cursor-pointer items-center justify-center rounded-full transition-colors',
              canAdd ? 'right-[46px]' : 'right-[18px]',
              lit
                ? 'hover:text-primary-8 text-white hover:bg-white'
                : 'text-primary-8 hover:bg-gray-500/20'
            )}
            onClick={() => {
              if (isExpanded) collapse();
              else {
                revealOnOpen();
                expand();
              }
            }}
          >
            <Chevron rotate={isExpanded ? 90 : 0} />
          </button>
        )}

        {canAdd && (
          <button
            type="button"
            data-testid={`scan-config-add-entry-${rootElement}`}
            aria-label={`Add ${rootElementSchema.singular_name.toLowerCase()}`}
            title={`Add ${rootElementSchema.singular_name.toLowerCase()}`}
            onClick={handleAddClick}
            className={cn(
              'absolute inset-y-0 right-[18px] my-auto flex size-6 cursor-pointer items-center justify-center rounded-full transition-colors',
              lit
                ? 'hover:text-primary-8 text-white hover:bg-white'
                : 'text-primary-8 hover:bg-primary-8 bg-white hover:text-white'
            )}
          >
            <RiAddLine className="size-4" />
          </button>
        )}
      </div>

      {rootElementSchema.ui_element === ScanConfigUIElementDict.EModelOptimisationParameters && (
        <EModelMechanismsTabs
          rootElement={rootElement}
          selectedRootElement={selectedRootElement}
          selectedMechanismsTab={selectedMechanismsTab}
          onSelectTab={(key) => {
            setSelectedRootElement(rootElement);
            setSelectedMechanismsTab(key);
            setEditing(true);
          }}
        />
      )}

      {rootElementSchema.ui_element === ScanConfigUIElementDict.BlockDictionary &&
        (hasSection || hasHighlights) && (
          <BlockDictionaryEntries
            schema={schema}
            rootElement={rootElement}
            selectedEntry={selectedEntry}
            selectedRootElement={selectedRootElement}
            formShown={formShown}
            handleEntryClick={handleEntryClick}
            campaignId={campaignId}
            loading={loading}
            readOnly={!!readOnly}
            isChatReady={isChatReady}
            setEditing={setEditing}
            setSelectedEntry={setSelectedEntry}
            setSelectedRootElement={setSelectedRootElement}
            newKey={newKey}
            setNewKey={setNewKey}
            isEditingKey={isEditingKey}
            setIsEditingKey={setIsEditingKey}
            highlights={highlights}
            visible={isExpanded && hasEntries}
            rootElementSchema={rootElementSchema}
          />
        )}
    </div>
  );
}

type TEModelTabsProps = Omit<
  React.ComponentProps<typeof EModelOptimisationMechanismsTabList>,
  'value' | 'errors'
>;

function EModelMechanismsTabs(props: TEModelTabsProps) {
  const [value] = useBlockState(props.rootElement);
  const errors = useConfigErrors();

  return <EModelOptimisationMechanismsTabList {...props} value={value ?? null} errors={errors} />;
}

function SelectedUnionVariantLabel({
  rootElementSchema,
  rootElement,
  fallbackTitle,
}: {
  rootElementSchema:
    | IBlockSingle
    | IBlockDictionary
    | IRootBlockUnion
    | IEModelOptimisationParameters;
  rootElement: string;
  fallbackTitle?: string;
}) {
  const unionSchema =
    rootElementSchema.ui_element === ScanConfigUIElementDict.BlockUnion
      ? (rootElementSchema as IRootBlockUnion)
      : undefined;
  const discriminator = unionSchema?.discriminator;
  const discriminatorProp =
    (typeof discriminator === 'string' ? discriminator : discriminator?.propertyName) ?? 'type';
  const selectedType = useConfigValue(
    useCallback(
      (config: Config) => {
        const block = config[rootElement];
        const type = isPlainObject(block) ? block[discriminatorProp] : undefined;
        return typeof type === 'string' ? type : undefined;
      },
      [rootElement, discriminatorProp]
    )
  );

  if (!unionSchema) return fallbackTitle && renderMathInText(fallbackTitle);

  const selectedVariant = selectedType
    ? unionSchema.oneOf.find((o: TBlock) => {
        const typeProp = o.properties?.[discriminatorProp];
        return typeProp && isType(typeProp) && typeProp.const === selectedType;
      })
    : undefined;

  const title = selectedVariant?.title ?? fallbackTitle;
  return title && renderMathInText(title);
}
