import { useRef } from 'react';

import { GridActionType } from '@/features/data-grid/core';
import { mergePageSelection } from '@/features/data-grid/renderers/aggrid/selection';
import { SchemaSelectionMode } from '@/features/data-grid/renderers/table/constants';
import { pickRow } from '@/features/data-grid/renderers/table/helpers';

import type { GridController } from '@/features/data-grid/core';
import type { TSchemaSelectionMode } from '@/features/data-grid/renderers/aggrid/selection';
import type { IPickAnchor, IPickKeys, IPicks } from '@/features/data-grid/renderers/table/types';

export function useRowPicks<Row>({
  controller,
  mode,
  pageIds,
  pickable,
}: {
  controller: GridController<Row>;
  mode?: TSchemaSelectionMode;
  pageIds: string[];
  pickable: ReadonlySet<string>;
}) {
  const anchor = useRef<IPickAnchor>({});

  const store = (picks: IPicks) => {
    anchor.current = picks.anchor;
    controller.store.dispatch({
      type: GridActionType.SetSelection,
      ids: mergePageSelection(mode, controller.store.getSnapshot().selection, pageIds, [
        ...picks.picked,
      ]),
    });
  };

  const pick = (id: string, keys: IPickKeys) =>
    store(
      pickRow({
        id,
        keys,
        single: mode === SchemaSelectionMode.Single,
        picked: controller.store.getSnapshot().selection.filter((other) => pickable.has(other)),
        anchor: anchor.current,
        pageIds,
        pickable,
      })
    );

  const pickPage = (all: boolean) =>
    store({ picked: all ? [...pickable] : [], anchor: all ? { all } : {} });

  return { pick, pickPage };
}
