import {
  EntityLifecycleStatus,
  EntityLifecycleStatusLabel,
} from '@/api/entitycore/types/shared/global';
import { LIFECYCLE_STATUS_RENDERER } from '@/features/data-grid/bindings/entitycore/renderers/lifecycle-status-cell';
import {
  Align,
  ColumnPin,
  FilterOptionsKind,
  FreeEntryKind,
  OperatorId,
  SortDirection,
} from '@/features/data-grid/core';
import {
  getWorkflowListingLabels,
  getWorkflowRunTarget,
  getWorkflowTypeLabel,
  getWorkflowTypeSortKey,
  WORKFLOW_CATEGORY_FIELD,
} from '@/ui/segments/workflows/config';
import {
  WORKFLOW_ACTIVITY_ACTIONS_COLUMN_WIDTH,
  WORKFLOW_ACTIVITY_ACTIONS_RENDERER,
  WORKFLOW_ACTIVITY_DATE_RENDERER,
  WORKFLOW_ACTIVITY_STATUS_RENDERER,
} from '@/ui/segments/workflows/elements/workflow-activity-cells';

import type { IWorkflowRun } from '@/api/entitycore/types/entities/workflow-run';
import type { IAdvancedFilterGroup, IGridSchema } from '@/features/data-grid/core';
import type { WorkspaceContext } from '@/types/common';
import type { TActivityValue } from '@/ui/segments/workflows/config';

/**
 * SORT SAFETY — `/entity/workflow-run` orders only on `name`, `creation_date` and
 * `update_date`; entitycore 422s on anything else. Only those three may carry `sortable: true`.
 */

/** `/entity/workflow-run` params with no column here. Auxiliary columns join the panel when hidden. */
const workflowActivityAdvancedFilters: ReadonlyArray<IAdvancedFilterGroup> = [
  {
    id: 'record',
    label: 'Filters',
    filters: [
      {
        id: 'id',
        label: 'ID',
        field: 'id',
        operators: [OperatorId.In, OperatorId.Eq],
        description: 'The entity id of the activity itself',
      },
    ],
  },
];

export interface IWorkflowActivitySchemaArgs {
  /** workspace the Status cell fetches a campaign's runs against */
  workspace: WorkspaceContext;
  /** the categories the Category filter offers, as the user's feature flags allow */
  categories: ReadonlyArray<{ value: TActivityValue; label: string }>;
}

/** Id of the Category column, whose filter clears a Type of another Category. */
export const WORKFLOW_RUN_CATEGORY_COLUMN = 'category';
/** Id of the Type column, whose filter its own options ignore. */
export const WORKFLOW_RUN_TYPE_COLUMN = 'type';

/** The Category and Type of a row, as the pickers name them. */
export function workflowRunLabels(row: IWorkflowRun): { category: string; type: string } {
  const target = getWorkflowRunTarget(row.workflow_type);
  return getWorkflowListingLabels({
    activity: target?.activity,
    targetType: target?.targetType,
  });
}

/** One string per counts object, so a refreshed count re-renders the badge. */
const joinedStatusCounts = (row: IWorkflowRun): string =>
  Object.entries(row.execution_status_counts ?? {})
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([status, count]) => `${status}:${count}`)
    .join(',');

/**
 * The workflow-activity listing schema, on the rows of `/entity/workflow-run`. Built per
 * workspace: `cellRendererParams` is the only channel into a keyed renderer.
 */
export function buildWorkflowActivitySchema({
  workspace,
  categories,
}: IWorkflowActivitySchemaArgs): IGridSchema<IWorkflowRun> {
  return {
    id: 'workflow-activity',
    getRowId: (row) => row.id,
    defaultSort: [{ columnId: 'creationDate', direction: SortDirection.Desc }],
    advancedFilters: workflowActivityAdvancedFilters,
    columns: [
      {
        // not sortable: entitycore has no category — see SORT SAFETY
        id: WORKFLOW_RUN_CATEGORY_COLUMN,
        header: 'Category',
        getValue: (row) => workflowRunLabels(row).category,
        width: { fitContent: true },
        filter: {
          // one Category, as `workflow_category`: the data source sends its workflow types
          operators: [OperatorId.Eq],
          field: WORKFLOW_CATEGORY_FIELD,
          options: {
            kind: FilterOptionsKind.Static,
            items: categories.map(({ value, label }) => ({ id: value, label })),
          },
        },
      },
      {
        // not sortable: `workflow_type` is computed by entitycore — see SORT SAFETY
        id: WORKFLOW_RUN_TYPE_COLUMN,
        header: 'Type',
        getValue: (row) => workflowRunLabels(row).type,
        width: { fitContent: true },
        filter: {
          // one type, as `workflow_type`; only the types with runs, from the `workflow_type` facet
          operators: [OperatorId.Eq],
          field: 'workflow_type',
          options: {
            kind: FilterOptionsKind.Facets,
            formatLabel: getWorkflowTypeLabel,
            sortKey: getWorkflowTypeSortKey,
            pickExact: true,
          },
        },
      },
      {
        id: 'name',
        header: 'Name',
        sortable: true,
        sortField: 'name',
        getValue: (row) => row.name ?? '',
        width: { minWidth: 160, flex: 2 },
        essential: true,
        filter: {
          operators: [OperatorId.Ilike, OperatorId.In, OperatorId.Eq],
          targets: [
            {
              id: 'name',
              label: 'Name',
              // `name__ilike` / `name__in` / `name`; names, not UUIDs, so free entry is text
              field: 'name',
              operators: [OperatorId.Ilike, OperatorId.In, OperatorId.Eq],
              freeEntry: FreeEntryKind.Text,
              placeholder: 'Enter part of an activity name',
            },
          ],
        },
      },
      {
        id: 'creationDate',
        header: 'Date',
        sortable: true,
        sortField: 'creation_date',
        getValue: (row) => row.creation_date ?? '',
        cellRenderer: WORKFLOW_ACTIVITY_DATE_RENDERER,
        width: { fitContent: true },
      },
      {
        id: 'createdBy',
        header: 'Created by',
        // not sortable — see SORT SAFETY
        getValue: (row) => row.created_by?.pref_label ?? '',
        width: { fitContent: true },
        filter: {
          // `created_by__pref_label__in` / `…__ilike`; options from the `created_by` facet
          operators: [OperatorId.In, OperatorId.Ilike],
          field: 'created_by__pref_label',
          facetKey: 'created_by',
          options: { kind: FilterOptionsKind.Facets },
        },
      },
      {
        // the row's `execution_status_counts`; no wire filter, no ordering
        id: 'status',
        header: 'Status',
        align: Align.Center,
        // never shown: a refetched row re-renders only the cells whose value changed, so the
        // counts must count as one for its badge to follow them
        getValue: joinedStatusCounts,
        cellRenderer: WORKFLOW_ACTIVITY_STATUS_RENDERER,
        cellRendererParams: { workspace },
        // the badge opens its own card of executions on hover
        ownHoverCard: true,
        width: { fitContent: true },
      },
      {
        /**
         * Auxiliary, so its filter is offered by one surface at a time: the advanced
         * panel while hidden, its column header once ticked on. Both key the entry by
         * this column id, so an applied filter survives the move.
         *
         * Not the Status column, which is the campaign's execution status.
         */
        id: 'lifecycleStatus',
        header: 'Lifecycle status',
        auxiliary: true,
        // `lifecycle_status` is in no endpoint's ordering fields
        sortable: false,
        getValue: (row) => row.lifecycle_status ?? '',
        cellRenderer: LIFECYCLE_STATUS_RENDERER,
        width: { fitContent: true },
        filter: {
          operators: [OperatorId.In, OperatorId.Eq],
          field: 'lifecycle_status',
          options: {
            kind: FilterOptionsKind.Static,
            items: Object.values(EntityLifecycleStatus).map((status) => ({
              id: status,
              label: EntityLifecycleStatusLabel[status],
            })),
          },
          description: 'Whether the record is a draft, active or disqualified',
        },
      },
      {
        // frozen right so the actions stay reachable however far the row scrolls
        id: 'actions',
        header: 'Actions',
        align: Align.Center,
        // never shown: a refetched row re-renders only the cells whose value changed, and the
        // actions work on the row as it now is, so an edit (a new `update_date`) must count
        // as a change here
        getValue: (row) => row.update_date ?? '',
        cellRenderer: WORKFLOW_ACTIVITY_ACTIONS_RENDERER,
        pinned: ColumnPin.Right,
        movable: false,
        // `essential`, not `alwaysVisible`: a bulk deselect keeps it, but its own
        // checkbox still works, so the chooser entry is not permanently disabled
        essential: true,
        width: {
          width: WORKFLOW_ACTIVITY_ACTIONS_COLUMN_WIDTH,
          minWidth: WORKFLOW_ACTIVITY_ACTIONS_COLUMN_WIDTH,
          resizable: false,
        },
      },
    ],
  };
}
