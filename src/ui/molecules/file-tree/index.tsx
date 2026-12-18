'use client';
// beui.dev/components/motion/file-tree — the app's icons and palette, curved branch lines, and `foldOnSelect`

import { motion, useReducedMotion } from 'motion/react';
import {
  Children,
  Fragment,
  isValidElement,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { EASE_OUT, SPRING_LAYOUT, SPRING_SWAP } from '@/constants/motion';
import { Icon } from '@/ui/molecules/icon';
import { MiddleEllipsis } from '@/ui/molecules/middle-ellipsis';
import { SharedLayoutBg } from '@/ui/molecules/shared-layout-bg';
import { cn } from '@/utils/css-class';

import type { KeyboardEvent, ReactNode } from 'react';

type TTreeItem = IFileTreeRowProps & {
  readonly folder: boolean;
  readonly children: readonly TTreeItem[];
};

type TFlatRow = {
  readonly item: TTreeItem;
  readonly depth: number;
  readonly parentId: string | null;
  readonly position: number;
  readonly setSize: number;
  /** One per level above its parent: true where that level's line runs on past this row. */
  readonly rails: readonly boolean[];
};

export interface IFileTreeRowProps {
  readonly value: string;
  readonly name: string;
  /** The row's tooltip; its name when none. */
  readonly hint?: string;
  readonly icon?: ReactNode;
  /** Shown at the end of the row (a count). */
  readonly end?: ReactNode;
  readonly className?: string;
}

export interface IFileTreeFolderProps extends IFileTreeRowProps {
  readonly children?: ReactNode;
}

export interface IFileTreeProps {
  readonly children: ReactNode;
  readonly label: string;
  readonly value: string | null;
  readonly onValueChange: (value: string) => void;
  readonly expanded: ReadonlySet<string>;
  readonly onExpandedChange: (expanded: ReadonlySet<string>) => void;
  /** True (default): picking a folder also folds it. False: only its chevron folds it. */
  readonly foldOnSelect?: boolean;
  /**
   * Called when a key moves focus to another row (the arrow keys, Home, End): WAI-ARIA's
   * "selection follows focus", left to the host so it can preview what a pick would open.
   */
  readonly onFocusChange?: (value: string) => void;
  /** Extra left padding per level, in px. */
  readonly indent?: number;
  readonly className?: string;
}

/** Read by FileTree, renders nothing alone. */
export function FileTreeFolder(_props: IFileTreeFolderProps) {
  return null;
}

/** Read by FileTree, renders nothing alone. */
export function FileTreeFile(_props: IFileTreeRowProps) {
  return null;
}

const ROW_ENTER = { duration: 0.22, ease: EASE_OUT } as const;
const BRANCH_DRAW = { duration: 0.3, ease: EASE_OUT } as const;
const NO_MOTION = { duration: 0 } as const;
const RAIL = 'absolute top-0 bottom-0 w-px bg-neutral-2';

/** The x of the line that leads to the rows of a folder at `level`: under its chevron. */
const lineAt = (level: number, indent: number): number => 15 + level * indent;

function itemsOf(children: ReactNode): TTreeItem[] {
  const items: TTreeItem[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement<IFileTreeFolderProps>(child)) return;
    if (child.type === Fragment) {
      items.push(...itemsOf(child.props.children));
      return;
    }
    if (child.type !== FileTreeFolder && child.type !== FileTreeFile) return;
    const folder = child.type === FileTreeFolder;
    items.push({ ...child.props, folder, children: folder ? itemsOf(child.props.children) : [] });
  });
  return items;
}

function rowsOf(
  items: readonly TTreeItem[],
  expanded: ReadonlySet<string>,
  depth = 0,
  parentId: string | null = null,
  rails: readonly boolean[] = []
): TFlatRow[] {
  return items.flatMap((item, index) => {
    const row = { item, depth, parentId, position: index + 1, setSize: items.length, rails };
    if (!item.folder || !expanded.has(item.value) || item.children.length === 0) return [row];
    const inner = depth === 0 ? [] : [...rails, index < items.length - 1];
    return [row, ...rowsOf(item.children, expanded, depth + 1, item.value, inner)];
  });
}

/** The row that shows `value`: itself, or its nearest folded parent. */
function shownOf(
  items: readonly TTreeItem[],
  expanded: ReadonlySet<string>,
  value: string | null
): string | null {
  for (const item of items) {
    if (item.value === value) return value;
    const inner = shownOf(item.children, expanded, value);
    if (inner !== null) return expanded.has(item.value) ? inner : item.value;
  }
  return null;
}

export function FileTree({
  children,
  label,
  value,
  onValueChange,
  expanded,
  onExpandedChange,
  foldOnSelect = true,
  onFocusChange,
  indent = 14,
  className,
}: IFileTreeProps) {
  const reduce = useReducedMotion() ?? false;
  const [focusedId, setFocusedId] = useState<string | null>(value);
  const rowRefs = useRef(new Map<string, HTMLButtonElement>());
  const items = useMemo(() => itemsOf(children), [children]);
  const rows = useMemo(() => rowsOf(items, expanded), [items, expanded]);
  const shown = useMemo(() => shownOf(items, expanded, value), [items, expanded, value]);

  useEffect(() => {
    if (shown === null) return;
    rowRefs.current
      .get(shown)
      ?.scrollIntoView({ block: 'nearest', behavior: reduce ? 'instant' : 'smooth' });
  }, [shown, reduce]);

  const focusedRow =
    focusedId !== null && rows.some(({ item }) => item.value === focusedId)
      ? focusedId
      : (rows[0]?.item.value ?? null);
  if (focusedId !== focusedRow) setFocusedId(focusedRow);

  const focusRow = useCallback((id: string) => {
    setFocusedId(id);
    const row = rowRefs.current.get(id);
    if (row) row.focus();
    else requestAnimationFrame(() => rowRefs.current.get(id)?.focus());
  }, []);

  const fold = useCallback(
    (id: string) => {
      const next = new Set(expanded);
      if (!next.delete(id)) next.add(id);
      onExpandedChange(next);
    },
    [expanded, onExpandedChange]
  );

  const pick = (row: TFlatRow): void => {
    onValueChange(row.item.value);
    if (row.item.folder && foldOnSelect) fold(row.item.value);
  };

  const onKey = (event: KeyboardEvent<HTMLButtonElement>, row: TFlatRow): void => {
    const index = rows.indexOf(row);
    const previous = rows[index - 1];
    const next = rows[index + 1];
    const open = expanded.has(row.item.value);
    const moveTo = (value: string): void => {
      focusRow(value);
      onFocusChange?.(value);
    };
    const go = (to: TFlatRow | undefined): void => {
      event.preventDefault();
      if (to) moveTo(to.item.value);
    };
    if (event.key === 'ArrowDown') go(next);
    else if (event.key === 'ArrowUp') go(previous);
    else if (event.key === 'Home') go(rows[0]);
    else if (event.key === 'End') go(rows.at(-1));
    else if (event.key === 'ArrowRight' && row.item.folder) {
      event.preventDefault();
      if (!open) fold(row.item.value);
      else if (next?.parentId === row.item.value) moveTo(next.item.value);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      if (row.item.folder && open) fold(row.item.value);
      else if (row.parentId) moveTo(row.parentId);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      pick(row);
    }
  };

  return (
    <SharedLayoutBg
      role="tree"
      aria-label={label}
      aria-multiselectable="false"
      inset={0}
      pillClassName="rounded-full"
      pillContainerClassName="inset-y-auto top-0 h-8"
      className={cn('min-w-0', className)}
    >
      {rows.map((row) => {
        const { item, depth } = row;
        const open = item.folder && expanded.has(item.value);
        return (
          <motion.div
            key={item.value}
            layout={reduce ? false : 'position'}
            initial={reduce ? false : { opacity: 0, y: -6 }}
            animate={{
              opacity: 1,
              y: 0,
              transition: reduce
                ? NO_MOTION
                : { ...ROW_ENTER, delay: Math.min(row.position * 0.025, 0.1) },
            }}
            transition={reduce ? NO_MOTION : SPRING_LAYOUT}
          >
            <button
              ref={(node) => {
                if (node) rowRefs.current.set(item.value, node);
                else rowRefs.current.delete(item.value);
              }}
              type="button"
              role="treeitem"
              aria-level={depth + 1}
              aria-posinset={row.position}
              aria-setsize={row.setSize}
              aria-selected={shown === item.value}
              aria-expanded={item.folder ? open : undefined}
              tabIndex={focusedRow === item.value ? 0 : -1}
              title={item.hint ?? item.name}
              onFocus={() => setFocusedId(item.value)}
              onKeyDown={(event) => onKey(event, row)}
              onClick={() => pick(row)}
              className={cn(
                'group/tree relative flex h-8 w-full min-w-0 items-center gap-2 rounded-full border-0 bg-transparent pr-3 text-left text-[13px] leading-5 text-primary-9 outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-primary-4 focus-visible:ring-inset aria-selected:bg-primary-0 aria-selected:font-semibold',
                item.className
              )}
              style={{ paddingLeft: 8 + depth * indent }}
            >
              {row.rails
                .flatMap((runs, level) => (runs ? [lineAt(level, indent)] : []))
                .map((left) => (
                  <span
                    key={left}
                    aria-hidden="true"
                    data-line="rail"
                    className={RAIL}
                    style={{ left }}
                  />
                ))}
              {depth > 0 && row.position < row.setSize ? (
                <span
                  aria-hidden="true"
                  data-line="rail"
                  className={RAIL}
                  style={{ left: lineAt(depth - 1, indent) }}
                />
              ) : null}
              {depth > 0 ? (
                <motion.span
                  aria-hidden="true"
                  data-line="elbow"
                  initial={reduce ? false : { opacity: 0, scale: 0.6 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={reduce ? NO_MOTION : BRANCH_DRAW}
                  className="absolute top-0 h-1/2 origin-top-left rounded-bl-[9px] border-0 border-b border-l border-solid border-neutral-2"
                  style={{
                    left: lineAt(depth - 1, indent),
                    width: indent + (item.folder ? -4 : 5),
                  }}
                />
              ) : null}
              <motion.span
                aria-hidden="true"
                animate={{ rotate: open ? 90 : 0 }}
                transition={reduce ? NO_MOTION : SPRING_SWAP}
                className={cn(
                  'grid size-4 flex-none place-items-center rounded-full text-neutral-4',
                  !item.folder && 'invisible',
                  item.folder && !foldOnSelect && 'hover:bg-primary-1'
                )}
                onClick={(event) => {
                  if (!item.folder || foldOnSelect) return;
                  event.stopPropagation();
                  fold(item.value);
                }}
              >
                <Icon name="chevronRight" size={11} stroke={2.4} />
              </motion.span>
              {item.icon ? (
                <span className="flex flex-none text-neutral-4" aria-hidden="true">
                  {item.icon}
                </span>
              ) : null}
              <MiddleEllipsis text={item.name} className="flex-1" />
              {item.end}
            </button>
          </motion.div>
        );
      })}
    </SharedLayoutBg>
  );
}
