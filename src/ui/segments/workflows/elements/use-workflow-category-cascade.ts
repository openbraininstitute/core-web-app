import { useEffect } from 'react';

import { FilterValueKind, GridActionType } from '@/features/data-grid/core';
import { isWorkflowTypeOfActivity } from '@/ui/segments/workflows/config';
import {
  WORKFLOW_RUN_CATEGORY_COLUMN,
  WORKFLOW_RUN_TYPE_COLUMN,
} from '@/ui/segments/workflows/elements/workflow-activity-schema';

import type { IWorkflowRun } from '@/api/entitycore/types/entities/workflow-run';
import type { GridController, IGridState } from '@/features/data-grid/core';

/** The one value picked in a column's filter, if any. */
function pickedIn(state: IGridState, columnId: string): string | null {
  const value = state.filters[columnId]?.value;
  return value?.kind === FilterValueKind.Text && value.text ? value.text : null;
}

/**
 * Whether the Type filter must be cleared after the Category changed from `previous`: only
 * when a new Category is picked and the picked Type is not one of its types.
 */
export function mustClearWorkflowType(previous: string | null, state: IGridState): boolean {
  const category = pickedIn(state, WORKFLOW_RUN_CATEGORY_COLUMN);
  const type = pickedIn(state, WORKFLOW_RUN_TYPE_COLUMN);
  if (!category || category === previous || !type) return false;
  return !isWorkflowTypeOfActivity(type, category);
}

/** A new Category clears the picked Type when the Type is not one of its types. */
export function useWorkflowCategoryCascade(controller: GridController<IWorkflowRun>) {
  useEffect(() => {
    const { store } = controller;
    let previous = pickedIn(store.getSnapshot(), WORKFLOW_RUN_CATEGORY_COLUMN);
    return store.subscribe(() => {
      const state = store.getSnapshot();
      const category = pickedIn(state, WORKFLOW_RUN_CATEGORY_COLUMN);
      const clear = mustClearWorkflowType(previous, state);
      previous = category;
      if (clear) {
        store.dispatch({
          type: GridActionType.SetFilter,
          columnId: WORKFLOW_RUN_TYPE_COLUMN,
          entry: null,
        });
      }
    });
  }, [controller]);
}
