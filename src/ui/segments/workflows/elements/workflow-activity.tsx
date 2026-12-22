'use client';

import { useCallback, useMemo } from 'react';

import { DEFAULT_PAGE_MEDIUM_SIZE } from '@/constants';
import {
  createDefaultOperatorRegistry,
  GridActionType,
  GridController,
} from '@/features/data-grid/core';
import { GridSearch } from '@/features/data-grid/host/grid-search';
import {
  createDefaultPersistence,
  DataGrid,
  layoutKeyFor,
  useConnectedController,
  useGridStateSlice,
} from '@/features/data-grid/react';
import { AgGridRenderer } from '@/features/data-grid/renderers/aggrid';
import { useFlags } from '@/features/feature-flags';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { listActivities } from '@/ui/segments/workflows/config';
import { useWorkflowCategoryCascade } from '@/ui/segments/workflows/elements/use-workflow-category-cascade';
import { useWorkflowRunStatusRefresh } from '@/ui/segments/workflows/elements/use-workflow-run-status-refresh';
import {
  buildWorkflowActivityCellRenderers,
  WorkflowHoverCard,
} from '@/ui/segments/workflows/elements/workflow-activity-cells';
import { buildWorkflowActivitySchema } from '@/ui/segments/workflows/elements/workflow-activity-schema';
import { WorkflowDetailsEditor } from '@/ui/segments/workflows/elements/workflow-details-editor';
import { createWorkflowRunDataSource } from '@/ui/segments/workflows/elements/workflow-run-data-source';
import { keyBuilder } from '@/ui/use-query-keys/workspace';
import { cn } from '@/utils/css-class';

import type { EntityCoreObjectTypes } from '@/api/entitycore/types';
import type { IWorkflowRun } from '@/api/entitycore/types/entities/workflow-run';
import type { IGridState } from '@/features/data-grid/core';

/** Grid section id — namespaces the persisted column layout away from the browse pages. */
const WORKFLOW_ACTIVITY_SECTION = 'workflow-activity';
/** Where the column layout is saved; a new version drops layouts saved for other columns. */
const WORKFLOW_ACTIVITY_LAYOUT = `${WORKFLOW_ACTIVITY_SECTION}-v4`;

const WORKFLOW_RUN_DATA_TYPE = 'workflow_run';

const selectFreeTextSearch = (state: IGridState): string => state.freeTextSearch;

const renderHoverCard = (row: IWorkflowRun) => (
  <WorkflowHoverCard row={row as unknown as EntityCoreObjectTypes} />
);

/** One registry for every workflow-activity grid, so remounts resolve the same objects. */
const CELL_RENDERERS = buildWorkflowActivityCellRenderers();

/** The workflow runs of the project, of every type; Category and Type are column filters. */
export function WorkflowActivity() {
  const { virtualLabId, projectId } = useWorkspace();
  const featureFlags = useFlags();

  const workspace = useMemo(() => ({ virtualLabId, projectId }), [projectId, virtualLabId]);

  const categories = useMemo(
    () =>
      listActivities(featureFlags)
        .filter((activity) => !activity.disabled)
        .map(({ value, label }) => ({ value, label })),
    [featureFlags]
  );

  const schema = useMemo(
    () => buildWorkflowActivitySchema({ workspace, categories }),
    [workspace, categories]
  );

  const operators = useMemo(() => createDefaultOperatorRegistry(), []);

  const controller = useMemo(
    () =>
      new GridController<IWorkflowRun>({
        schema,
        context: { dataType: WORKFLOW_RUN_DATA_TYPE, section: WORKFLOW_ACTIVITY_SECTION },
        instanceKey: `${WORKFLOW_ACTIVITY_SECTION}:${virtualLabId}:${projectId}`,
        persistence: createDefaultPersistence(
          layoutKeyFor(WORKFLOW_ACTIVITY_LAYOUT, WORKFLOW_RUN_DATA_TYPE)
        ),
        defaultPageSize: DEFAULT_PAGE_MEDIUM_SIZE,
      }),
    [schema, virtualLabId, projectId]
  );
  useConnectedController(controller);
  useWorkflowCategoryCascade(controller);

  const handleSearch = useCallback(
    (text: string) => controller.store.dispatch({ type: GridActionType.SetFreeTextSearch, text }),
    [controller]
  );
  const freeTextSearch = useGridStateSlice(controller, selectFreeTextSearch);

  const dataSource = useMemo(
    () => createWorkflowRunDataSource({ schema, context: workspace }),
    [schema, workspace]
  );

  const params = useMemo(
    () => ({ authorized_project_id: projectId, authorized_public: false }),
    [projectId]
  );

  const queryKey = useMemo(
    () => keyBuilder.workflowActivity({ virtualLabId, projectId }),
    [virtualLabId, projectId]
  );
  useWorkflowRunStatusRefresh({ queryKey, context: workspace });

  return (
    <WorkflowDetailsEditor>
      <section
        id="activity-table-with-filters"
        data-testid="activity-table-with-filters"
        className={cn('flex h-full w-full min-w-0 flex-col before:shadow-lg after:shadow-md')}
      >
        <div
          className="flex h-full w-full min-h-0 flex-col [&_[data-testid=data-grid-toolbar]_button]:h-[42px] [&_[data-testid=data-grid-toolbar]_button]:min-w-[42px] [&_[data-testid=data-grid-toolbar]_button_svg]:size-[22px]! [&_[data-testid=data-grid-toolbar]_button_svg]:shrink-0"
          id="workflow-activities-table"
          data-testid="workflow-activities-table"
        >
          <DataGrid<IWorkflowRun>
            controller={controller}
            dataSource={dataSource}
            renderer={AgGridRenderer}
            operators={operators}
            cellRenderers={CELL_RENDERERS}
            queryKey={queryKey}
            params={params}
            loadingLabel="activities"
            rowHoverCard={renderHoverCard}
            className="min-h-0 flex-1"
            framed
            toolbarSlots={{
              left: (
                <h2 className="text-primary-9 m-0 px-1 text-[22px] leading-[32px] font-bold">
                  Project workflows
                </h2>
              ),
              search: (
                <GridSearch
                  openOnMount
                  onSearch={handleSearch}
                  value={freeTextSearch}
                  // wider than the default so the whole hint is readable
                  inputWidthClass="w-96"
                  placeholder="Search entities by name, ID"
                />
              ),
            }}
          />
        </div>
      </section>
    </WorkflowDetailsEditor>
  );
}
