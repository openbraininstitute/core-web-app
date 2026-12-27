import { memo } from 'react';

import { renderKeyedCell } from '@/features/data-grid/renderers/aggrid/cell-host';
import {
  EMPTY_PLACEHOLDER,
  isEmptyCellValue,
  renderCellValue,
} from '@/features/data-grid/renderers/aggrid/empty-cell';
import { LocalizedText } from '@/ui/molecules/localized-text';

import type { ICellContentProps } from '@/features/data-grid/renderers/table/types';

function CellContentImpl<Row>({
  source,
  fitted,
  hostsExpander,
  staysBlank,
  row,
  rowIndex,
  value,
  registry,
}: ICellContentProps<Row>) {
  const { cellRenderer, cellRendererParams } = source;
  const params = { rendererKey: cellRenderer, ...cellRendererParams, fitted };
  const keyed = renderKeyedCell(registry, cellRenderer, { row, rowIndex, value, params });
  if (keyed !== undefined) {
    return fitted ? <span className="inline-flex max-w-full items-center">{keyed}</span> : keyed;
  }
  if (cellRenderer && !hostsExpander) return renderCellValue(value);
  if (!staysBlank && isEmptyCellValue(value)) return EMPTY_PLACEHOLDER;
  if (value == null) return null;
  return source.localized ? <LocalizedText>{String(value)}</LocalizedText> : String(value);
}

export const CellContent = memo(CellContentImpl) as typeof CellContentImpl;
