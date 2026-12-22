'use client';

import { WarningOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { useAtomValue, useSetAtom } from 'jotai';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { dataBrowseListingUsesBrainRegionHierarchy } from '@/api/entitycore/types/extended-entity-type';
import { BrainRegionDirection } from '@/api/entitycore/types/shared/request';
import { isNotAuthorizedError } from '@/api/error';
import { getVirtualLab } from '@/api/virtual-lab-svc/queries/virtual-lab';
import { DEFAULT_PAGE_SIZE, FACETS_ONLY_PAGE, WorkspaceScope, WorkspaceSection } from '@/constants';
import { mergeOrderByWithOverride } from '@/entity-configuration/definitions/types';
import { getEntityByExtendedType } from '@/entity-configuration/domain/helpers';
import {
  isEntitySelectableForActivity,
  workflowBlockedRowClass,
} from '@/entity-configuration/domain/workflow-eligibility';
import { isWorkflowPickerSection } from '@/entity-configuration/domain/workflow-lifecycle-eligibility';
import { PortalRegionBanner } from '@/features/brain-region-hierarchy/components/region-banner';
import {
  speciesSelectionModeAtom,
  workspaceHierarchySpeciesAtom,
} from '@/features/brain-region-hierarchy/context';
import { useWorkspaceHierarchyRegistry } from '@/features/brain-region-hierarchy/hooks';
import { SpeciesSelectionMode } from '@/features/brain-region-hierarchy/types';
// NB: import these from their specific modules (NOT the entitycore barrel) — the
// barrel pulls in the registry, which statically imports the circuit plugin schema,
// whose body imports THIS host; going through the barrel would form a module-init
// cycle (the registry's definitions would see `undefined` for the circuit entry).
import { getCellRenderers } from '@/features/data-grid/bindings/entitycore/cell-renderers';
import {
  isRowInOwnershipFilters,
  withOwnershipColumns,
  withoutOwnershipColumns,
} from '@/features/data-grid/bindings/entitycore/columns/ownership';
import { createEntitycorePagedDataSource } from '@/features/data-grid/bindings/entitycore/data-source.paged';
import {
  createDefaultOperatorRegistry,
  GridActionType,
  GridController,
  SelectionMode,
  SelectionScope,
} from '@/features/data-grid/core';
import { GridSearch } from '@/features/data-grid/host/grid-search';
import { gridFilteredTotalAtom } from '@/features/data-grid/host/grid-total';
import { gridQueryKey } from '@/features/data-grid/listing-queries';
import {
  createDefaultPersistence,
  DataGrid,
  FACETS_STALE_MS,
  layoutKeyFor,
  selectionKeyFor,
  useConnectedController,
  useGridStateSlice,
} from '@/features/data-grid/react';
import { AgGridRenderer, DATA_GRID_LOCALE_TEXT } from '@/features/data-grid/renderers/aggrid';
import {
  createCardsRenderer,
  GridView,
  GridViewToggle,
} from '@/features/data-grid/renderers/cards';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { EmptyInline } from '@/ui/molecules/feedback-card';
import { GenericError } from '@/ui/molecules/generic-error';
import { EntityDeleteButton } from '@/ui/segments/data-table/elements/delete-button';
import { EntityDownloadButton } from '@/ui/segments/data-table/elements/download-button';
import { EntityTypeSelector } from '@/ui/segments/data-table/elements/entity-selector';
import { makeDataKey, makeListingStateKey } from '@/ui/segments/data-table/elements/helpers';
import { DownloadPanel } from '@/ui/segments/explore/circuit/elements/download-panel';
import { UploadDataButton } from '@/ui/segments/explore/upload-data-button';
import { MiniDetailView } from '@/ui/segments/mini-detail-view';
import {
  makeSelectEntityClickEvent,
  useMiniDetailView,
  useSelectEntityClickEvent,
} from '@/ui/segments/mini-detail-view/event';
import { keyBuilder as workspaceKeyBuilder } from '@/ui/use-query-keys/workspace';
import { cn } from '@/utils/css-class';
import { log } from '@/utils/logger';
import { getWorkspaceScopeFilters, isProjectPrivateRecord } from '@/utils/workspace-scope';

import type { FC, ReactNode } from 'react';
import type { EntityCoreObjectTypes } from '@/api/entitycore/types';
import type { EntityCoreIdentifiableNamed } from '@/api/entitycore/types/shared/global';
import type { TAnyEntityGridDefinition } from '@/features/data-grid/bindings/entitycore';
import type { IOwnershipRow } from '@/features/data-grid/bindings/entitycore/columns/ownership';
import type {
  IGridDataSource,
  IGridState,
  TFacets,
  TGridContextValue,
} from '@/features/data-grid/core';
import type {
  IDataGridSelection,
  IDataGridToolbarSlots,
  IDetailRuntime,
  IExpandColumnConfig,
} from '@/features/data-grid/react';
import type { TGridView } from '@/features/data-grid/renderers/cards';
import type { BrowseEntityScopeProps } from '@/features/views/listing/types';
import type { IListingVariant } from '@/features/views/listing/variants/types';

/** Module-level, so each slice subscription keeps one reader. */
const selectFreeTextSearch = (state: IGridState): string => state.freeTextSearch;
const selectFilters = (state: IGridState) => state.filters;

export interface IBrowseEntityGridProps extends BrowseEntityScopeProps {
  definition: TAnyEntityGridDefinition;
  /** the resolved variant, when the listing is one (plugin bodies adapt to it) */
  variant?: IListingVariant;
}

/**
 * Optional strategy overrides accepted by {@link EntityDataGrid}, supplied by custom
 * entity bodies (registered via `definition.plugin`) to specialize the shared
 * template. Row callbacks are typed to `EntityCoreIdentifiableNamed`; plugins narrow
 * via a cast.
 */
export interface IEntityDataGridOverrides {
  /** replaces the default entitycore paged data source (e.g. a view-aware source). */
  dataSourceOverride?: IGridDataSource<EntityCoreIdentifiableNamed>;
  /** merged into the request params → part of the query key, so changes refetch. */
  extraParams?: Record<string, unknown>;
  /** merged into the toolbar slots (e.g. a view toggle). */
  extraToolbarSlots?: Partial<IDataGridToolbarSlots>;
  /** per-row css class hook (e.g. hierarchy gray-out). */
  getRowClass?: (row: EntityCoreIdentifiableNamed) => string | undefined;
  /** replaces the schema-derived detail runtime (e.g. a recursive detail). */
  detailOverride?: IDetailRuntime<EntityCoreIdentifiableNamed>;
  /** places the expand control inside a data column instead of a leading column. */
  expandColumn?: IExpandColumnConfig;
  /** extra AND-ed enable gate on top of the shared species/scope gate. */
  extraEnabled?: boolean;
  /**
   * Extra host-defined factors merged into the controller's {@link IGridContext}, so a
   * schema can gate columns/filters on a plugin-only dimension. Memoise it: a new
   * object identity rebuilds the controller.
   */
  extraFactors?: Readonly<Record<string, TGridContextValue>>;
  /** replaces the bulk Download's archive with the page's own download of the picks */
  onDownloadSelection?: (rows: EntityCoreIdentifiableNamed[]) => void;
}

export type TEntityDataGridProps = IBrowseEntityGridProps & IEntityDataGridOverrides;

/**
 * The reusable template body behind the AG Grid listing. Owns the shared workspace
 * integration — brain-region/species gating + reset, scope/params, `MiniDetailView`,
 * bulk actions, error UX, toolbar assembly — and hands the grid its request params
 * and `enabled` gate. Columns, filters, sort and paging live in the entity's
 * `IGridSchema`; a plugin body wraps this with {@link IEntityDataGridOverrides}.
 */
export function EntityDataGrid({
  definition,
  id,
  classNames,
  section = WorkspaceSection.Data,
  requireBrainRegion: requireBrainRegionProp,
  requireMiniDetailView = true,
  defaultBrainRegion,
  dataType,
  scope: defaultScope,
  miniViewProps,
  mainTableProps,
  allowSearch = true,
  allowQuery = true,
  allowDownload,
  allowDelete,
  allowUpload,
  framed,
  requireSpeciesSelector,
  requireScopeSelector,
  requireEntityTypeSelector,
  extraQueryParams,
  listQueryFn,
  facetsQueryFn,
  dataSourceOverride,
  extraParams,
  extraToolbarSlots,
  getRowClass,
  detailOverride,
  expandColumn,
  extraEnabled,
  extraFactors,
  onDownloadSelection,
  detailVariant,
}: TEntityDataGridProps) {
  const { virtualLabId, projectId } = useWorkspace();
  const pathname = usePathname();
  const scope =
    defaultScope ?? (requireScopeSelector ? WorkspaceScope.Combined : WorkspaceScope.Public);
  const { selectedBrainRegion } = useWorkspaceHierarchyRegistry();
  const speciesSelectionMode = useAtomValue(speciesSelectionModeAtom);
  const workspaceSpecies = useAtomValue(workspaceHierarchySpeciesAtom);
  const entity = getEntityByExtendedType({ type: dataType });

  const { mdv, setMdv } = useMiniDetailView();
  const [activeRowId, setActiveRowId] = useState<string | undefined>(undefined);
  useSelectEntityClickEvent<EntityCoreIdentifiableNamed>((event) => {
    setMdv(event.detail.display);
    setActiveRowId(event.detail.display ? (event.detail.data?.id ?? undefined) : undefined);
  });
  useEffect(() => {
    setMdv(false);
    return () => {
      makeSelectEntityClickEvent({ display: false, data: null });
      setMdv(false);
    };
  }, [setMdv]);

  const requireBrainRegion =
    requireBrainRegionProp ?? dataBrowseListingUsesBrainRegionHierarchy(dataType);
  const isAllSpeciesMode = speciesSelectionMode === SpeciesSelectionMode.All;
  const brainRegionId = defaultBrainRegion ?? selectedBrainRegion?.id;
  const hasBrainRegion = Boolean(brainRegionId);

  const { dataKey } = makeDataKey({ virtualLabId, projectId, section, dataType, scope, id });
  // Data's saved filters are shared by every workspace; elsewhere this is `dataKey`
  const stateKey = makeListingStateKey({ virtualLabId, projectId, section, dataType, scope, id });
  const stateKeyIsShared = stateKey !== dataKey;

  // Publish the grid's filtered total under this dataKey so the data sidebar's
  // "x of y" counters follow the grid's filters/search. Cleared on unmount so a
  // stale count never survives the listing it came from.
  const setGridTotal = useSetAtom(gridFilteredTotalAtom(dataKey));
  const handleTotalChange = useCallback(
    ({ total, loading }: { total: number; loading: boolean }) => {
      if (!loading) setGridTotal(total);
    },
    [setGridTotal]
  );
  useEffect(() => () => setGridTotal(undefined), [setGridTotal]);

  const operators = useMemo(() => createDefaultOperatorRegistry(), []);
  const cellRenderers = getCellRenderers(definition);

  // A picker supplying `onCellClick` navigates instead of opening the mini-detail panel.
  const onCellClick = mainTableProps?.onCellClick;
  const handleRowClick = useCallback(
    (row: EntityCoreIdentifiableNamed) => {
      if (onCellClick) {
        onCellClick(pathname, row, dataType);
        return;
      }
      makeSelectEntityClickEvent({ display: true, data: row });
    },
    [onCellClick, pathname, dataType]
  );

  // Picker selection is opt-in: only when `mainTableProps` supplies both a type and
  // an `onRowsSelected` callback. Otherwise selection stays schema-driven (bulk actions).
  const selectionType = mainTableProps?.selectionType;
  const onRowsSelected = mainTableProps?.onRowsSelected;
  const controlledSelectedRows = mainTableProps?.selectedRows;
  const pickerIsRowSelectable = mainTableProps?.isRowSelectable;
  const pickerHideSelectAll = mainTableProps?.hideSelectAll;
  const selectionScope = mainTableProps?.selectionScope ?? SelectionScope.Shared;
  const applyWorkflowGating = isWorkflowPickerSection(section);
  const workflowGate = useCallback(
    (row: EntityCoreIdentifiableNamed) => isEntitySelectableForActivity(row, section),
    [section]
  );
  const pickerSelection = useMemo<
    IDataGridSelection<EntityCoreIdentifiableNamed> | undefined
  >(() => {
    if (!selectionType || !onRowsSelected) return undefined;
    // a row is selectable only if every active gate allows it: the workflow gate (picker
    // sections: lifecycle, and on Simulate the circuit size) and the caller's cap predicate.
    const gate = applyWorkflowGating ? workflowGate : undefined;
    const composedIsRowSelectable =
      gate && pickerIsRowSelectable
        ? (row: EntityCoreIdentifiableNamed) => gate(row) && pickerIsRowSelectable(row)
        : (gate ?? pickerIsRowSelectable);
    return {
      mode: selectionType === 'radio' ? SelectionMode.Single : SelectionMode.Multi,
      selectedRows: controlledSelectedRows,
      onChange: onRowsSelected,
      isRowSelectable: composedIsRowSelectable,
      headerCheckbox: pickerHideSelectAll ? false : undefined,
    };
  }, [
    selectionType,
    onRowsSelected,
    controlledSelectedRows,
    applyWorkflowGating,
    workflowGate,
    pickerIsRowSelectable,
    pickerHideSelectAll,
  ]);

  const composedGetRowClass = useCallback(
    (row: EntityCoreIdentifiableNamed) => {
      const pluginClass = getRowClass?.(row);
      const workflowClass = applyWorkflowGating ? workflowBlockedRowClass(row, section) : undefined;
      return cn(pluginClass, workflowClass) || undefined;
    },
    [getRowClass, applyWorkflowGating, section]
  );
  const resolvedGetRowClass = getRowClass || applyWorkflowGating ? composedGetRowClass : undefined;

  const speciesKey = isAllSpeciesMode ? 'all' : workspaceSpecies?.hierarchId;
  const controller = useMemo(
    () =>
      new GridController<EntityCoreIdentifiableNamed>({
        schema: definition.schema,
        context: {
          dataType,
          section,
          scope,
          species: speciesKey,
          factors: extraFactors,
        },
        instanceKey: stateKey,
        // The session slice is keyed by `stateKey` (no workspace in Data, so filters follow
        // the user across projects, the page reset in another one), the layout slice by
        // section + entity type only. The selection slice keeps the workspace, since its
        // rows belong to one project, but drops the scope, which carries the basket across a
        // scope toggle — at construction, so the store is never observed empty mid-swap.
        persistence: createDefaultPersistence(
          layoutKeyFor(section, dataType),
          selectionScope === SelectionScope.Shared
            ? selectionKeyFor({ section, dataType, virtualLabId, projectId, id })
            : undefined,
          stateKeyIsShared ? `${virtualLabId}/${projectId}` : undefined
        ),
        defaultPageSize: DEFAULT_PAGE_SIZE,
      }),
    [
      definition,
      stateKey,
      stateKeyIsShared,
      dataType,
      section,
      scope,
      speciesKey,
      extraFactors,
      selectionScope,
      virtualLabId,
      projectId,
      id,
    ]
  );
  useConnectedController(controller);

  const handleSearch = useCallback(
    (text: string) =>
      controller.store.dispatch({
        type: GridActionType.SetFreeTextSearch,
        text,
      }),
    [controller]
  );

  const freeTextSearch = useGridStateSlice(controller, selectFreeTextSearch);
  const filters = useGridStateSlice(controller, selectFilters);

  const extraOrderBy = extraQueryParams?.order_by;
  const defaultDataSource = useMemo(
    () =>
      createEntitycorePagedDataSource<EntityCoreIdentifiableNamed>({
        dataType,
        schema: definition.schema,
        context: { virtualLabId, projectId },
        listQueryFn,
        // when a loader-scoped facets override exists, facets come from it instead of
        // the source's own facets-only request
        withFacets: !facetsQueryFn,
        transformParams: extraOrderBy
          ? (params) => ({
              ...params,
              order_by: mergeOrderByWithOverride(extraOrderBy, params.order_by),
            })
          : undefined,
      }),
    [dataType, definition, virtualLabId, projectId, listQueryFn, facetsQueryFn, extraOrderBy]
  );
  const dataSource = dataSourceOverride ?? defaultDataSource;

  // Reset grid state when the species identity changes — but not on the initial
  // mount, so a persisted snapshot survives navigation.
  const prevSpeciesKeyRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    const speciesKey = isAllSpeciesMode
      ? SpeciesSelectionMode.All
      : (workspaceSpecies?.hierarchId ?? undefined);
    if (speciesKey === undefined) return;
    if (prevSpeciesKeyRef.current === undefined) {
      prevSpeciesKeyRef.current = speciesKey;
      return;
    }
    if (prevSpeciesKeyRef.current === speciesKey) return;
    prevSpeciesKeyRef.current = speciesKey;
    controller.resetState();
  }, [controller, isAllSpeciesMode, workspaceSpecies?.hierarchId]);

  const params = useMemo(() => {
    const brainRegionQuery =
      !isAllSpeciesMode && requireBrainRegion && hasBrainRegion
        ? {
            within_brain_region_brain_region_id: brainRegionId,
            within_brain_region_direction: BrainRegionDirection.ASCENDANTS_AND_DESCENDANTS,
          }
        : {};
    const { order_by: _orderByOverride, ...extras } = extraQueryParams ?? {};
    return {
      ...brainRegionQuery,
      ...extras,
      ...(requireScopeSelector ? {} : getWorkspaceScopeFilters(scope, { virtualLabId, projectId })),
      // Merged last so a plugin can override; these participate in the query key.
      ...extraParams,
    };
  }, [
    isAllSpeciesMode,
    requireBrainRegion,
    hasBrainRegion,
    brainRegionId,
    extraQueryParams,
    requireScopeSelector,
    scope,
    virtualLabId,
    projectId,
    extraParams,
  ]);

  const enabled =
    allowQuery &&
    (isAllSpeciesMode || !requireBrainRegion || hasBrainRegion) &&
    (extraEnabled ?? true);

  // Per row, not per listing: a Combined listing mixes public and owned records.
  const resolveRowIsPrivate = useCallback(
    (record: EntityCoreObjectTypes) => isProjectPrivateRecord(record, projectId),
    [projectId]
  );

  // Gates `MiniDetailView`'s notebook delete and course-sync actions.
  const { data: virtualLabData } = useQuery({
    queryKey: workspaceKeyBuilder.getOneLab({ virtualLabId }),
    queryFn: () => getVirtualLab({ id: virtualLabId }),
    enabled: requireMiniDetailView && !!virtualLabId,
    staleTime: 1000 * 60 * 5,
  });

  const cardsAvailable = section === WorkspaceSection.Data && !pickerSelection;
  const [view, setView] = useState<TGridView>(GridView.Cards);
  const showCards = cardsAvailable && view === GridView.Cards;
  const onViewChange = (next: TGridView) => {
    setView(next);
    if (next === GridView.Cards) setMdv(false);
  };
  const renderer = useMemo(
    () =>
      showCards
        ? createCardsRenderer({
            section,
            dataType,
            isPrivate: resolveRowIsPrivate,
            virtualLabData,
          })
        : AgGridRenderer,
    [showCards, section, dataType, resolveRowIsPrivate, virtualLabData]
  );

  // A loader-scoped override replaces the source's own facets-only request, so it has
  // to be fetched here or set filters show "No options". Same request scope as the
  // grid, minus the grid's own column filters.
  const facetsQuery = useQuery({
    queryKey: gridQueryKey(dataType, dataKey, 'host-facets', params),
    queryFn: () =>
      facetsQueryFn?.({
        filters: { ...params, ...FACETS_ONLY_PAGE },
        context: { virtualLabId, projectId },
      }),
    enabled: enabled && Boolean(facetsQueryFn),
    // The buckets of a listing change when data is registered, not on every mount or
    // focus: the facet call is entitycore's most expensive request, so a listing
    // reopened within the window reuses the last answer.
    staleTime: FACETS_STALE_MS,
    refetchOnWindowFocus: false,
  });
  const externalFacets = facetsQueryFn ? (facetsQuery.data as TFacets | undefined) : undefined;

  const schemaDetail = useMemo<IDetailRuntime<EntityCoreIdentifiableNamed> | undefined>(() => {
    if (!definition.schema.detail || !definition.renderDetail) return undefined;
    const isExpandable = definition.schema.detail.isExpandable;
    return {
      provider: {
        canExpand: (row) => isExpandable?.(row) ?? true,
        fetch: entity?.api?.expandRow
          ? (row) =>
              // biome-ignore lint/suspicious/noExplicitAny: expandRow's param is an intersection of all entity types (same cast as the legacy listing)
              entity.api.expandRow?.(row as any, { virtualLabId, projectId }) ??
              Promise.resolve(null)
          : undefined,
      },
      render: definition.renderDetail,
    };
  }, [definition, entity, virtualLabId, projectId]);
  const detail = detailOverride ?? schemaDetail;

  const toolbarBrainRegion = useMemo<ReactNode>(
    () =>
      requireSpeciesSelector ? (
        <PortalRegionBanner
          compact
          dataKey={dataKey}
          className={cn('w-110', classNames?.filterClassNames?.speciesSelector)}
        />
      ) : undefined,
    [requireSpeciesSelector, dataKey, classNames?.filterClassNames]
  );

  return (
    <>
      <div
        id={`data-table-container-${dataType}`}
        data-testid="data-table-container"
        className={cn(
          'h-full min-h-0 w-full min-w-0 rounded-2xl [grid-area:body]',
          // a framed table clips itself, and clipping here would cut off its card's edge
          framed ? 'overflow-visible' : 'overflow-hidden',
          classNames?.container
        )}
      >
        <DataGrid<EntityCoreIdentifiableNamed>
          controller={controller}
          dataSource={dataSource}
          renderer={renderer}
          operators={operators}
          cellRenderers={cellRenderers}
          queryKey={gridQueryKey(dataType, dataKey)}
          params={params}
          enabled={enabled}
          facets={externalFacets}
          facetsUnavailable={facetsQueryFn ? facetsQuery.isError && !facetsQuery.data : undefined}
          detail={detail}
          getRowClass={resolvedGetRowClass}
          expandColumn={expandColumn}
          className="h-full"
          gridClassName={classNames?.tableClassNames?.container}
          onRowClick={handleRowClick}
          getRowTestId={(row) => `data-grid-row-${row.name}`}
          noRowsOverlay={
            detailVariant && <EmptyInline message={DATA_GRID_LOCALE_TEXT.noRowsToShow} />
          }
          activeRowId={mdv ? activeRowId : undefined}
          selection={pickerSelection}
          framed={framed}
          hideFooter={showCards}
          toolbarSlots={{
            action: allowUpload ? <UploadDataButton compact entityType={dataType} /> : undefined,
            brainRegion: toolbarBrainRegion,
            entityType: requireEntityTypeSelector?.enabled ? (
              <EntityTypeSelector
                compact
                options={requireEntityTypeSelector.options}
                value={requireEntityTypeSelector.value}
                onSelect={requireEntityTypeSelector.onSelect}
              />
            ) : undefined,
            view: cardsAvailable ? (
              <GridViewToggle value={view} onChange={onViewChange} />
            ) : undefined,
            search: allowSearch ? (
              <GridSearch onSearch={handleSearch} value={freeTextSearch} />
            ) : undefined,
            // Merged last so a plugin adds without disturbing the shared controls.
            ...(showCards ? undefined : extraToolbarSlots),
          }}
          renderBulkActions={
            showCards
              ? undefined
              : ({ selectedRows, selectedCount, clearSelection, deselectRows }) => (
                  // Buttons only: framed, the grid keeps them beside Upload data with a clear icon,
                  // otherwise the "N selected" count and Clear live in the footer. Each
                  // badge shows what ITS action will touch: Download takes the whole basket, so
                  // it gets `selectedCount`; Delete can only reach this project's rows, so it
                  // counts those itself rather than promising a number it will not deliver.
                  <div className="flex items-center gap-2">
                    {allowDownload && (
                      <EntityDownloadButton<EntityCoreIdentifiableNamed>
                        expanding
                        selectedRows={selectedRows}
                        selectionCount={selectedCount}
                        dataType={dataType}
                        clearSelectedRows={clearSelection}
                        workspace={{ virtualLabId, projectId }}
                        onDownload={onDownloadSelection}
                      />
                    )}
                    {allowDelete && (
                      <EntityDeleteButton<EntityCoreIdentifiableNamed>
                        expanding
                        selectedRows={selectedRows}
                        dataType={dataType}
                        clearSelectedRows={clearSelection}
                        deselectRows={deselectRows}
                        workspace={{ virtualLabId, projectId }}
                        // a selection keeps rows the filters now hide, and the confirm lists them apart
                        isRowShown={
                          requireScopeSelector
                            ? (row) =>
                                isRowInOwnershipFilters(row as IOwnershipRow, filters, projectId)
                            : undefined
                        }
                      />
                    )}
                  </div>
                )
          }
          renderCount={({ total, loading }) =>
            loading ? (
              <span
                role="status"
                data-testid="data-grid-result-count-loading"
                aria-label="Loading results count"
                className="flex items-center gap-1.5"
              >
                <span className="inline-block h-4 w-8 animate-pulse rounded-full bg-gray-200" />
                <span className="inline-block h-4 w-14 animate-pulse rounded-full bg-gray-200" />
              </span>
            ) : (
              <span
                data-testid="data-grid-result-count"
                className="text-xs text-gray-600"
              >{`${total.toLocaleString()} results`}</span>
            )
          }
          renderError={(error) => renderListingError(error, entity?.title)}
          onTotalChange={handleTotalChange}
          queryOptions={{
            refetchOnWindowFocus: false,
          }}
        />
      </div>
      {requireMiniDetailView && (
        <div
          id="mini-detail-view-container"
          className={cn(
            'h-full min-h-0 w-full min-w-0',
            '[grid-area:mini-view]',
            { hidden: !mdv },
            classNames?.miniView
          )}
        >
          <MiniDetailView
            section={section}
            dataType={dataType}
            isPrivate={resolveRowIsPrivate}
            virtualLabData={virtualLabData}
            {...miniViewProps}
          />
        </div>
      )}
      <DownloadPanel />
    </>
  );
}

/**
 * Renders the entity's plugin body when its definition registers one, else the shared
 * {@link EntityDataGrid} template. The component type is selected by stable per-mount
 * inputs, so there is no rules-of-hooks hazard.
 *
 * A plugin mounts only on the Data browse listing (section `data`, no picker
 * selection); workflow surfaces and pickers get the plain shared template.
 */
export function BrowseEntityGrid(props: IBrowseEntityGridProps) {
  const definition = props.requireScopeSelector
    ? withOwnershipColumns(props.definition)
    : withoutOwnershipColumns(props.definition);
  const isExplore =
    (props.section ?? WorkspaceSection.Data) === WorkspaceSection.Data &&
    !props.mainTableProps?.selectionType;
  const Body: FC<IBrowseEntityGridProps> =
    definition.plugin && isExplore ? definition.plugin.Body : EntityDataGrid;
  return <Body {...props} definition={definition} />;
}

/** Listing-level error UX, with a dedicated NOT_AUTHORIZED message. */
function renderListingError(error: unknown, entityTitle?: string): ReactNode {
  log('error', error);
  let content: ReactNode = `An error occurred while fetching "${entityTitle ?? 'entities'}" data for this region. We are sorry about the inconvenience. Please contact support.`;
  let shouldContactSupport = true;

  if (isNotAuthorizedError(error)) {
    shouldContactSupport = false;
    content = (
      <>
        You don&apos;t have permission to access{' '}
        <strong className="lowercase">{`${entityTitle ?? 'these'} entities`}</strong> in this
        project.
        <div className="h-3" />
        <p className="text-xl font-light">
          Please check that you are a member of the virtual lab and project, or reach out to your
          project administrator to request access.
        </p>
      </>
    );
  }

  return (
    <div data-testid="data-grid-error">
      <GenericError
        shouldContactSupport={shouldContactSupport}
        content={content}
        icon={<WarningOutlined className="fill-current [font-size:inherit]" />}
        cls={{ content: 'max-w-3xl' }}
      />
    </div>
  );
}
