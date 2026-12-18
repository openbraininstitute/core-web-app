import {
  CheckOutlined,
  CloseOutlined,
  DeleteOutlined,
  EditOutlined,
  LinkOutlined,
  WarningFilled,
} from '@ant-design/icons';
import { Input } from 'antd';
import { kebabCase } from 'es-toolkit/compat';
import { useSetAtom } from 'jotai';
import { AnimatePresence, motion } from 'motion/react';
import { Fragment, memo, useEffect, useMemo, useRef, useState } from 'react';

import { deleteEntry, renameEntry } from '@/features/scan-config/commands';
import { blockLabel, blocksReferencing } from '@/features/scan-config/components/block-references';
import { DeleteBlockDialog } from '@/features/scan-config/components/delete-block-dialog';
import { DESCRIPTION_TOOLTIP_CLASS } from '@/features/scan-config/components/shared/box-class';
import {
  hoveredBlockAtom,
  useBlocksReferencing,
  useLinkedEntries,
} from '@/features/scan-config/hooks/use-block-references';
import { useEntryDiff } from '@/features/scan-config/hooks/use-entry-diff';
import {
  useEntryNames,
  useEntrySummaries,
  useGetConfig,
  useHasIssues,
  useSetConfig,
} from '@/features/scan-config/use-config-store';
import { MarkdownDescription } from '@/ui/molecules/markdown-description';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/ui/molecules/tooltip';
import { cn } from '@/utils/css-class';

import type { InputRef } from 'antd';
import type React from 'react';
import type { TBlockTarget } from '@/features/scan-config/components/rewrite-block-references';
import type { ConfigSchema, IBlockDictionary, TBlock } from '@/features/scan-config/types';
import type { ConfigHighlight } from '@/state/config-highlights';

import styles from './block-dictionary-entries.module.css';

/** An entry's own actions: shown only while the pointer is over the entry, or it has keyboard focus. */
const ENTRY_ACTION_CLASS = 'invisible group-hover/entry:visible group-focus-visible/entry:visible';

type EntryTabProps = Omit<React.ComponentProps<'div'>, 'onClick'> & {
  entryKey: string;
  isSelected: boolean;
  diffClass?: string;
  displayName: string;
  onClick: (event?: React.MouseEvent<HTMLDivElement>) => void;
};

/**
 * The tab element. Forwards `ref` and arbitrary DOM props so it can be the child of an
 * `asChild` Radix trigger rather than being wrapped in the trigger's own `<button>`.
 */
function EntryTab({
  entryKey,
  isSelected,
  diffClass,
  displayName,
  onClick,
  onKeyDown,
  className,
  children,
  ref,
  ...props
}: EntryTabProps) {
  return (
    /* biome-ignore lint/a11y/useSemanticElements: input cannot be nested inside button */
    <div
      role="button"
      id={`${kebabCase(entryKey)}-menu-block-dictionary-sub-entry__item`}
      tabIndex={0}
      data-active={isSelected}
      {...props}
      ref={ref}
      className={cn(
        'group/entry text-primary-8 flex h-12.5 min-h-12.5 min-w-37.5 items-center justify-between ',
        'rounded-full bg-gray-100 px-5 py-2 text-sm drop-shadow ',
        'hover:bg-linear-to-r hover:from-[#003A8C] hover:to-primary-10 hover:text-white gap-1',
        {
          'bg-linear-to-r from-[#003A8C] to-primary-10 text-white shadow-bnb': isSelected,
        },
        styles.entryButton,
        diffClass,
        className
      )}
      onClick={(evt) => onClick(evt)}
      onKeyDown={(evt) => {
        onKeyDown?.(evt);
        if (evt.key === ' ' || evt.key === 'Enter') {
          onClick();
        }
      }}
    >
      {children ?? (
        <div className="flex-1 min-w-0 text-left">
          <div className="flex items-center">
            <div className="inline-block truncate max-w-[24ch]">{displayName}</div>
          </div>
        </div>
      )}
    </div>
  );
}

/** The warning sign of one entry: shown while the entry has an issue. */
function EntryWarning({ rootElement, entry }: { rootElement: string; entry: string }) {
  const hasIssues = useHasIssues(`/${rootElement}/${entry}`);

  return hasIssues ? <WarningFilled className="text-yellow-400!" /> : null;
}

type TEntryProps = { schema: ConfigSchema; rootElement: string; entry: string };

/** How many blocks use this entry: shown only when some do. */
function EntryUsedByCount({ schema, rootElement, entry }: TEntryProps) {
  const count = useBlocksReferencing(schema, { dictionary: rootElement, name: entry }).length;
  if (count === 0) return null;
  return (
    <span
      data-testid={`scan-config-entry-used-by-${rootElement}-${entry}`}
      role="img"
      aria-label={`Used by ${count} block${count === 1 ? '' : 's'}`}
      className="flex items-center gap-0.5 text-xs tabular-nums opacity-70"
    >
      <LinkOutlined />
      {count}
    </span>
  );
}

const TOOLTIP_NAMES = 3;

/** The blocks that use this entry, for its tooltip. */
function EntryUsedByLine({ schema, rootElement, entry }: TEntryProps) {
  const usedBy = useBlocksReferencing(schema, { dictionary: rootElement, name: entry });
  if (usedBy.length === 0) return null;
  const names = usedBy.slice(0, TOOLTIP_NAMES).map((block) => blockLabel(schema, block));
  const hidden = usedBy.length - names.length;
  return (
    <div
      className="mt-2 text-sm"
      data-testid={`scan-config-entry-used-by-line-${rootElement}-${entry}`}
    >
      Used by: {names.join(', ')}
      {hidden > 0 && ` +${hidden} more`}
    </div>
  );
}

export default function BlockDictionaryEntries({
  rootElement,
  selectedEntry,
  selectedRootElement,
  formShown,
  handleEntryClick,
  campaignId,
  loading,
  readOnly,
  isChatReady,
  setEditing,
  setSelectedEntry,
  setSelectedRootElement,
  newKey,
  setNewKey,
  isEditingKey,
  setIsEditingKey,
  highlights = [],
  visible,
  rootElementSchema,
  schema,
}: {
  schema: ConfigSchema;
  rootElementSchema: IBlockDictionary;
  rootElement: string;
  selectedEntry: string;
  selectedRootElement: string;
  /** Whether the form column shows a form: the picked entry is lit only then, or while renamed. */
  formShown: boolean;
  handleEntryClick: (entry: string) => void;
  campaignId: string;
  loading: boolean;
  readOnly: boolean;
  isChatReady: boolean;
  setEditing: (editing: boolean) => void;
  setSelectedEntry: (entry: string) => void;
  setSelectedRootElement: (rootElement: string) => void;
  newKey: string;
  setNewKey: (k: string) => void;
  isEditingKey: boolean;
  setIsEditingKey: (k: boolean) => void;
  highlights?: ConfigHighlight[];
  visible: boolean;
}) {
  const entries = useEntrySummaries(rootElement);
  const allEntries = useEntryNames(schema);
  const getConfig = useGetConfig();
  const setConfig = useSetConfig();
  const newKeyError = allEntries.has(newKey) || !newKey || newKey === selectedEntry;
  const [pendingDelete, setPendingDelete] = useState<{
    name: string;
    users: TBlockTarget[];
  } | null>(null);
  const linked = useLinkedEntries(schema, rootElement);
  const setHovered = useSetAtom(hoveredBlockAtom);
  const unhover = (name: string) =>
    setHovered((prev) => (prev?.dictionary === rootElement && prev.name === name ? null : prev));

  useEffect(
    () => () => setHovered((prev) => (prev?.dictionary === rootElement ? null : prev)),
    [rootElement, setHovered]
  );

  const deleteBlock = (name: string) => {
    unhover(name);
    setEditing(false);
    setSelectedRootElement(rootElement);

    const config = getConfig();
    const next = deleteEntry(config, schema, { dictionary: rootElement, name });
    if (next === config) return;

    setConfig(next);
    setSelectedEntry('');
  };

  const renameInputRef = useRef<InputRef>(null);
  // Keying the focus effect off the renamed entry (not `isEditingKey`) refocuses only
  // when rename mode opens or moves to a different entry, not on every commit.
  const renamingEntryKey =
    isEditingKey && !readOnly && selectedRootElement === rootElement ? selectedEntry : null;

  useEffect(() => {
    if (!renamingEntryKey) return;
    renameInputRef.current?.focus();
  }, [renamingEntryKey]);

  const configKeys = useMemo(() => new Set(entries.map((entry) => entry.name)), [entries]);
  const {
    getEntryDiffClass,
    deletedEntries: deletedEntriesFromHighlights,
    addedEntries: addedEntriesFromHighlights,
  } = useEntryDiff(rootElement, highlights, configKeys);

  const onNameChangeConfirm = (
    e: React.MouseEvent<HTMLSpanElement, MouseEvent> | React.KeyboardEvent<HTMLInputElement>
  ) => {
    e.stopPropagation();

    if (newKeyError) return;

    const config = getConfig();
    const renamed = renameEntry(config, schema, {
      dictionary: selectedRootElement,
      from: selectedEntry,
      to: newKey,
    });
    if (renamed === config) return;

    setConfig(renamed);

    setIsEditingKey(false);
    setSelectedEntry(newKey);
    setNewKey('');
  };

  // folding the form mid-rename keeps the entry lit: the rename input's text is white
  const litEntry = (isSelected: boolean) => isSelected && (formShown || isEditingKey);

  function renderBlockTab(entry: string) {
    const isSelected = selectedRootElement === rootElement && entry === selectedEntry;
    const entryDiffClass = getEntryDiffClass(entry, litEntry(isSelected));

    // Always use the raw config key — formatting (upperFirst/lowerCase)
    // would turn "my_node_name" into "My node name" which is wrong in diffs.
    const displayName = entry;

    return (
      <EntryTab
        key={entry}
        entryKey={entry}
        isSelected={litEntry(isSelected)}
        diffClass={entryDiffClass}
        displayName={displayName}
        onClick={() => handleEntryClick(entry)}
      />
    );
  }

  const deletedConfigKeys = new Set(deletedEntriesFromHighlights);

  return (
    <>
      {pendingDelete && (
        <DeleteBlockDialog
          schema={schema}
          name={pendingDelete.name}
          users={pendingDelete.users}
          onCancel={() => setPendingDelete(null)}
          onConfirm={() => {
            deleteBlock(pendingDelete.name);
            setPendingDelete(null);
          }}
        />
      )}
      <AnimatePresence>
        {visible && (
          <motion.div
            data-scan-config-menu={`${rootElement}-menu-block-dictionary-sub-entry`}
            data-active={visible}
            key={rootElement}
            initial={{ y: -10, opacity: 0, height: 0, marginBottom: -12 }}
            animate={{ y: 0, opacity: 1, height: 'auto', marginBottom: 0 }}
            exit={{
              y: -10,
              height: 0,
              marginBottom: -12,
              opacity: 0,
            }}
            transition={{ duration: 0.3, ease: 'linear' }}
            className={cn('flex flex-col w-full z-0 mb-4!')}
          >
            {/* Hung off a rule under the open dictionary, as an open file group's files are. */}
            <div className="border-neutral-2 mt-1.5 ml-4 flex flex-col gap-1.5 border-l pl-3">
              <div
                id={`${rootElement}-menu-block-dictionary-sub-entry__container`}
                className="flex flex-col w-full gap-1.5"
              >
                {/* Render deleted entries first with red border */}
                {deletedEntriesFromHighlights.map((entry) => renderBlockTab(entry))}

                {/* Render added entries from highlights (restore flow, aiConfig may be null) */}
                {addedEntriesFromHighlights.map((entry) => renderBlockTab(entry))}

                {entries
                  .filter((entry) => !deletedConfigKeys.has(entry.name))
                  .map(({ name: subkey, type: blockType }) => {
                    const isSelected =
                      selectedRootElement === rootElement && subkey === selectedEntry;
                    const entryDiffClass = getEntryDiffClass(subkey, litEntry(isSelected));

                    return (
                      <Fragment key={subkey}>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <EntryTab
                              data-testid={`scan-config-entry-${rootElement}-${subkey}`}
                              data-linked={linked.has(subkey) || undefined}
                              onPointerEnter={() =>
                                setHovered({ dictionary: rootElement, name: subkey })
                              }
                              onFocus={() => setHovered({ dictionary: rootElement, name: subkey })}
                              onPointerLeave={() => unhover(subkey)}
                              onBlur={() => unhover(subkey)}
                              entryKey={subkey}
                              isSelected={litEntry(isSelected)}
                              diffClass={entryDiffClass}
                              displayName={subkey}
                              onClick={() => handleEntryClick(subkey)}
                            >
                              <div className="flex-1 min-w-0 text-left">
                                {isSelected && isEditingKey && !readOnly && (
                                  <>
                                    <Input
                                      value={newKey}
                                      className="inline-block h-5 w-[70%] text-sm outline-none"
                                      classNames={{
                                        input: 'border-none !bg-transparent text-white',
                                      }}
                                      ref={renameInputRef}
                                      onKeyDown={(e) => {
                                        e.stopPropagation();
                                        if (e.key === 'Enter') {
                                          onNameChangeConfirm(e);
                                        }
                                      }}
                                      maxLength={24}
                                      onClick={(e) => e.stopPropagation()}
                                      onChange={(v) => {
                                        v.stopPropagation();
                                        setNewKey(v.currentTarget.value);
                                      }}
                                      status={newKeyError ? 'error' : undefined}
                                      size="small"
                                    />
                                    <div className="ml-3 inline-block">
                                      <CheckOutlined
                                        className={cn('mr-2', newKeyError && 'opacity-30')}
                                        disabled={newKeyError}
                                        onClick={onNameChangeConfirm}
                                      />

                                      <CloseOutlined
                                        onClick={() => {
                                          setIsEditingKey(false);
                                          setNewKey('');
                                        }}
                                      />
                                    </div>
                                  </>
                                )}

                                {(!isSelected || (isSelected && !isEditingKey)) && (
                                  <div className="flex items-center">
                                    <div className="inline-block truncate max-w-[24ch]">
                                      {subkey}
                                    </div>
                                  </div>
                                )}
                              </div>

                              {/* Rename and delete at the pill's end, left of a warning where the entry
                                has one: an entry that is fine needs no tick. */}
                              <div className="flex items-center gap-2 text-[14px]">
                                {!readOnly &&
                                  !campaignId &&
                                  isChatReady &&
                                  highlights.length === 0 &&
                                  !(isSelected && isEditingKey) && (
                                    <EditOutlined
                                      className={ENTRY_ACTION_CLASS}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setSelectedRootElement(rootElement);
                                        setSelectedEntry(subkey);
                                        setIsEditingKey(true);
                                        setNewKey(subkey);
                                      }}
                                    />
                                  )}

                                {!campaignId &&
                                  !loading &&
                                  !readOnly &&
                                  isChatReady &&
                                  highlights.length === 0 && (
                                    <DeleteOutlined
                                      data-testid={`scan-config-entry-delete-${rootElement}-${subkey}`}
                                      className={cn('cursor-pointer', ENTRY_ACTION_CLASS)}
                                      onClick={(e: React.MouseEvent) => {
                                        e.stopPropagation();

                                        const users = blocksReferencing(getConfig(), schema, {
                                          dictionary: rootElement,
                                          name: subkey,
                                        });
                                        if (users.length === 0) {
                                          deleteBlock(subkey);
                                          return;
                                        }
                                        setPendingDelete({ name: subkey, users });
                                      }}
                                    />
                                  )}

                                <EntryUsedByCount
                                  schema={schema}
                                  rootElement={rootElement}
                                  entry={subkey}
                                />
                                <EntryWarning rootElement={rootElement} entry={subkey} />
                              </div>
                            </EntryTab>
                          </TooltipTrigger>
                          <TooltipContent
                            avoidCollisions
                            hideWhenDetached
                            align="end"
                            side="right"
                            showArrow={false}
                            className={DESCRIPTION_TOOLTIP_CLASS}
                          >
                            <div className="text-base">
                              <BlockDictionaryEntryTooltip
                                blockType={rootElementSchema.additionalProperties.oneOf.find(
                                  (v) =>
                                    blockType !== undefined && v.properties.type.const === blockType
                                )}
                              />
                              <EntryUsedByLine
                                schema={schema}
                                rootElement={rootElement}
                                entry={subkey}
                              />
                            </div>
                          </TooltipContent>
                        </Tooltip>
                      </Fragment>
                    );
                  })}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

const BlockDictionaryEntryTooltip = memo(
  ({ blockType }: { blockType?: TBlock }) => {
    if (!blockType) return null;
    return (
      <div className="flex flex-col gap-2">
        <div className="font-bold">{blockType.title}</div>
        <MarkdownDescription className="max-w-2xs">{blockType.description}</MarkdownDescription>
      </div>
    );
  },
  (prevProps, props) => {
    return prevProps.blockType?.properties.type.const === props.blockType?.properties.type.const;
  }
);
