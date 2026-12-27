import type { CSSProperties, PointerEvent, ReactNode, RefObject } from 'react';
import type {
  GridController,
  IGridState,
  IResolvedColumn,
  TColumnPin,
} from '@/features/data-grid/core';
import type { IDetailRuntime } from '@/features/data-grid/react';
import type { CellRendererRegistry } from '@/features/data-grid/react/cell-renderer-registry';
import type { IDetailRowHostProps } from '@/features/data-grid/react/detail-row-host';
import type { IColumnHeaderProps } from '@/features/data-grid/renderers/aggrid/header';
import type { MoveDirection } from '@/features/data-grid/renderers/table/constants';

export type TMoveDirection = (typeof MoveDirection)[keyof typeof MoveDirection];

export type TColumnWidths = IGridState['columnWidths'];

export interface ITableColumn<Row> {
  id: string;
  source: IResolvedColumn<Row>;
  pin?: TColumnPin;
  minWidth: number;
  movable: boolean;
  resizable: boolean;
  hostsExpander: boolean;
  staysBlank: boolean;
  fitted: boolean;
  cellClass: string;
  emptyCellClass: string;
  headerClass: string;
  style?: CSSProperties;
}

export interface ITableExpander<Row> {
  controller: GridController<Row>;
  detail: IDetailRuntime<Row>;
  align: 'left' | 'right';
  renderGlyph?: (open: boolean) => ReactNode;
}

export interface ITableLayout<Row> {
  columns: ReadonlyArray<ITableColumn<Row>>;
  selection?: {
    width: number;
    cellClass: string;
    headerClass: string;
  };
  leadingExpander: boolean;
}

export interface IPickKeys {
  shift: boolean;
  meta: boolean;
}

export interface IPickAnchor {
  root?: string;
  end?: string;
  all?: boolean;
}

export interface IPicks {
  picked: ReadonlyArray<string>;
  anchor: IPickAnchor;
}

export interface IColumnDrag {
  layer: HTMLElement;
  label: string;
  x: number;
  y: number;
  scrolling?: TMoveDirection;
}

export interface IRowHover<Row> {
  rest: (id: string, row: Row, rowRect: DOMRect, pointerX: number) => void;
  leave: () => void;
  hide: () => void;
}

export interface IColumnResize<Row> {
  start: (column: ITableColumn<Row>, event: PointerEvent<HTMLElement>) => void;
  drag: (event: PointerEvent<HTMLElement>) => void;
  stop: () => void;
  fit: (column: ITableColumn<Row>) => void;
  nudge: (column: ITableColumn<Row>, direction: TMoveDirection, repeated: boolean) => void;
}

export interface IResizeSession<Row> {
  column: ITableColumn<Row>;
  startX: number;
  startWidth: number;
  frozen: TColumnWidths;
  width?: number;
}

export interface IColumnMove<Row> {
  start: (column: ITableColumn<Row>, event: PointerEvent<HTMLElement>) => void;
  step: (column: ITableColumn<Row>, direction: TMoveDirection) => void;
}

export interface IPagePicks {
  picked: number;
  pickable: number;
  onPick: (all: boolean) => void;
}

export interface IHeaderCellProps<Row> {
  column: ITableColumn<Row>;
  context: IColumnHeaderProps['context'];
  resize: IColumnResize<Row>;
  move: IColumnMove<Row>;
}

export interface ITableHeaderProps<Row> extends Omit<IHeaderCellProps<Row>, 'column'> {
  layout: ITableLayout<Row>;
  pagePicks?: IPagePicks;
}

export interface ITableRowProps<Row> {
  row: Row;
  id: string;
  index: number;
  layout: ITableLayout<Row>;
  registry: CellRendererRegistry;
  expander?: ITableExpander<Row>;
  single: boolean;
  picked: boolean;
  pickable: boolean;
  active: boolean;
  className?: string;
  testId?: string;
  onPick: (id: string, keys: IPickKeys) => void;
  onOpen?: (row: Row) => void;
  hover?: IRowHover<Row>;
}

export interface ICellContentProps<Row>
  extends Pick<ITableColumn<Row>, 'source' | 'fitted' | 'hostsExpander' | 'staysBlank'> {
  row: Row;
  rowIndex: number;
  value: unknown;
  registry: CellRendererRegistry;
}

export interface IDetailRowProps<Row> extends Omit<IDetailRowHostProps<Row>, 'onHeight'> {
  scrollRef: RefObject<HTMLElement | null>;
}
