import type { TFilterValue } from '@/features/data-grid/core/domain/filter-model';
import type { TContextualValue } from '@/features/data-grid/core/domain/grid-context';

export const Align = {
  Left: 'left',
  Center: 'center',
  Right: 'right',
} as const;

export type TAlign = (typeof Align)[keyof typeof Align];

export interface IWidthSpec {
  width?: number;
  minWidth?: number;
  flex?: number;
  resizable?: boolean;
  /**
   * As wide as its header and the rows on screen need, and no wider: refitted whenever rows
   * arrive, until the user resizes it. Takes the place of `width` and `flex`, so suits cells
   * that render their content with the row, not after a request of their own.
   */
  fitContent?: boolean;
  /** With `fitContent`, the widest it fits to, so long text wraps or clips; dragging still widens it */
  maxWidth?: number;
}

export type TCellValue = string | number | boolean | null | undefined;

/** Discriminants for {@link TFilterOptionsSource}. */
export const FilterOptionsKind = {
  Facets: 'facets',
  Static: 'static',
  Async: 'async',
} as const;

export type TFilterOptionsKind = (typeof FilterOptionsKind)[keyof typeof FilterOptionsKind];

/** An option shown as an icon and its label in a tone; the rendering adapter resolves both names. */
export interface IFilterOptionBadge {
  icon: string;
  tone: string;
}

export interface IStaticFilterOption {
  id: string;
  label: string;
  badge?: IFilterOptionBadge;
  /** shown in a tooltip beside the option's badge */
  hint?: string;
}

/** Where a set/facet filter sources its selectable options. */
export type TFilterOptionsSource =
  | {
      kind: typeof FilterOptionsKind.Facets;
      /** display label of a bucket; the value sent to the API stays the bucket label */
      formatLabel?: (label: string) => string;
      /** order of the buckets in the picker, by bucket label; default: as the API returns them */
      sortKey?: (label: string) => string | number;
      /** the `eq` operator picks one bucket from a list instead of typing a value */
      pickExact?: boolean;
    }
  | {
      kind: typeof FilterOptionsKind.Static;
      items: ReadonlyArray<IStaticFilterOption>;
      /** false drops the search box, for a list too short to need one (default: true) */
      searchable?: boolean;
      /**
       * Every row matches one option: all show ticked while no filter is set, applying them
       * all clears the filter, and Apply is off while none is ticked.
       */
      exhaustive?: boolean;
    }
  | {
      kind: typeof FilterOptionsKind.Async;
      load: () => Promise<Array<{ id: string; label: string }>>;
    };

/** What a free-entry (paste-a-list) filter editor accepts. `uuid` is validated; `text` is not. */
export const FreeEntryKind = {
  Uuid: 'uuid',
  Text: 'text',
} as const;

export type TFreeEntryKind = (typeof FreeEntryKind)[keyof typeof FreeEntryKind];

/** Edge a column can be frozen against. See {@link IColumnModel.pinned}. */
export const ColumnPin = {
  Left: 'left',
  Right: 'right',
} as const;

export type TColumnPin = (typeof ColumnPin)[keyof typeof ColumnPin];

/**
 * One backend field a column can be filtered BY ("match by name" vs "match by id").
 * The editor shows a switch when a column declares more than one; the active
 * target's {@link field} is what gets serialized.
 */
export interface IFilterTarget {
  /** stable id, persisted on the filter entry (`'name'`, `'id'`, `'acronym'`, …) */
  id: string;
  /** sentence-case label shown in the "match by" switch */
  label: string;
  /** backend field used for serializing the filter when this target is active */
  field: string;
  /** ordered operator ids valid FOR THIS TARGET; index 0 is the default */
  operators: string[];
  /** option source for set/facet operators; omit for free-entry (id/UUID) targets */
  options?: TFilterOptionsSource;
  /** key under which facet options are returned; defaults to {@link field} */
  facetKey?: string;
  /** short help text shown at the top of the filter popup for this target */
  description?: TFilterDescription;
  /** overrides the placeholder derived from the active operator */
  placeholder?: string;
  /** token kind for a free-entry target (no {@link options}); defaults to UUID */
  freeEntry?: TFreeEntryKind;
  /** contextual availability (default: true) */
  available?: TContextualValue<boolean>;
}

/** One term and what it means, for a filter whose options need explaining. */
export interface IFilterTerm {
  term: string;
  text: string;
}

/** Help text for a filter popup: one sentence, or one line per term. */
export type TFilterDescription = string | ReadonlyArray<IFilterTerm>;

/** The workspace a column's request params can depend on, such as the current project. */
export interface IGridWorkspace {
  projectId?: string;
}

export interface IColumnFilter {
  /** ordered operator ids; index 0 is the default. Each must exist in the operator registry. */
  operators: string[];
  /** backend field used for serializing the filter; defaults to column.field ?? column.id */
  field?: string;
  /** option source for set/facet operators */
  options?: TFilterOptionsSource;
  /** key facet options are returned under, when it differs from {@link field} */
  facetKey?: string;
  /** short help text shown at the top of the filter popup */
  description?: TFilterDescription;
  /** contextual availability (default: true) */
  available?: TContextualValue<boolean>;
  /** fields this column can be filtered by; omit and the flat props above become one target */
  targets?: ReadonlyArray<IFilterTarget>;
  /** Turns the filter's value into request params itself, for a filter no single field expresses. */
  toParams?: (value: TFilterValue, workspace: IGridWorkspace) => Record<string, unknown>;
  /** Changing this filter keeps the selection: it only changes which rows are in view. */
  keepsSelection?: boolean;
}

/**
 * A renderer-agnostic column definition. Cell rendering is referenced by a string
 * `cellRenderer` key resolved by the rendering adapter's registry, so this type
 * (and the whole core ring) stays free of React / AG Grid.
 */
export interface IColumnModel<Row = unknown> {
  /** logical id — used in state, sort and filter models */
  id: string;
  /** backend field path; defaults to id. Used for serialization & sort. */
  field?: string;
  header: string;
  unit?: string;
  align?: TAlign;
  width?: IWidthSpec;
  sortable?: boolean;
  /** backend field(s) for order_by; defaults to field ?? id */
  sortField?: string | string[];
  /** value accessor (sort fallback, free-text search, export) */
  getValue?: (row: Row) => TCellValue;
  /** `getValue` writes a text that depends on the reader's language or time zone */
  localized?: boolean;
  /** cell renderer key resolved by the rendering adapter's cell-renderer registry */
  cellRenderer?: string;
  /** header renderer key, for a header that replaces the label, sort and filter icon */
  headerRenderer?: string;
  cellRendererParams?: Record<string, unknown>;
  /** the cells show a hover card of their own, so the grid's row hover card leaves them alone */
  ownHoverCard?: boolean;
  /** whether the column exists at all here (default: true); `false` drops it, chooser included */
  available?: TContextualValue<boolean>;
  /** position weight, ascending; ties keep declaration order */
  order?: TContextualValue<number>;
  /**
   * Start hidden but offered by the column chooser (default: false). Leave undefined
   * on an {@link auxiliary} column, which already implies it; setting it always wins.
   */
  hiddenByDefault?: TContextualValue<boolean>;
  /**
   * Hidden until the user ticks it in the column chooser, below the separator.
   *
   * Every backend-filterable field is represented exactly once — as a column or as an
   * entry in `schema.advancedFilters`, never both — so the advanced panel is derived:
   * `advancedFilters + auxiliary columns currently hidden`. Ticking one therefore moves
   * its filter from the panel into the column header; both key it by column id, so an
   * applied filter survives the move.
   *
   * Implies {@link hiddenByDefault}. Keep `sortable: false` unless the field is in the
   * endpoint's `ordering_model_fields` — entitycore 422s on anything else.
   */
  auxiliary?: boolean;
  /**
   * The user may never hide this column: its checkbox is disabled in the chooser, a bulk
   * deselect keeps it, and a persisted layout that hides it is repaired on load.
   */
  alwaysVisible?: boolean;
  /**
   * Kept visible by a BULK deselect, so "Select all" can never empty the grid. Not a
   * lock: the user can still hide it via its own checkbox. When a schema marks none,
   * {@link essentialColumnIds} falls back to the first non-auxiliary column.
   */
  essential?: boolean;
  /**
   * Whether the user may drag this column elsewhere (default: true). `false` pins it to
   * its declared slot: no drag handle, and any position a persisted `columnOrder`
   * records for it is ignored. For columns whose position carries meaning — e.g. the
   * one hosting a tree's expand chevron.
   */
  movable?: boolean;
  /**
   * Freeze the column against an edge so it stays put while the rest scrolls
   * horizontally. Position within the frozen region still comes from the column order,
   * so pair with {@link movable} `false` (and usually {@link alwaysVisible}) unless the
   * user is meant to move or hide it.
   */
  pinned?: TColumnPin;
  filter?: IColumnFilter;
}

/**
 * The columns a bulk deselect keeps visible: those marked `essential`, else the first
 * non-auxiliary one. In declaration order, and empty only for an empty column list.
 */
export function essentialColumnIds(
  columns: ReadonlyArray<{ id: string; auxiliary?: boolean; essential?: boolean }>
): Array<string> {
  const marked = columns.filter((c) => c.essential);
  if (marked.length > 0) return marked.map((c) => c.id);
  const fallback = columns.find((c) => !c.auxiliary) ?? columns[0];
  return fallback ? [fallback.id] : [];
}
