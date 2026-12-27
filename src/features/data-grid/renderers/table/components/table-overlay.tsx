import { GridLoader } from '@/features/data-grid/react/grid-loader';
import { DATA_GRID_LOCALE_TEXT } from '@/features/data-grid/renderers/locale';

import type { ReactNode } from 'react';

export function TableOverlay({
  loading,
  empty,
  loadingLabel,
  noRowsOverlay,
}: {
  loading: boolean;
  empty: boolean;
  loadingLabel?: string;
  noRowsOverlay?: ReactNode;
}) {
  if (loading) {
    return (
      <div className="absolute inset-0 z-3 bg-(--table-surface)/66">
        <GridLoader label={loadingLabel} />
      </div>
    );
  }
  if (!empty) return null;
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center pt-[48px]">
      {noRowsOverlay ?? DATA_GRID_LOCALE_TEXT.noRowsToShow}
    </div>
  );
}
