'use client';

import { useRouter } from '@bprogress/next';
import { notFound, useSearchParams } from 'next/navigation';
import { use, useCallback, useEffect, useMemo, useState, useTransition } from 'react';

import { INTERNAL_QUERY_CACHE_PREFIX } from '@/constants';
import { isEntitySelectableForActivity } from '@/entity-configuration/domain/workflow-eligibility';
import { limitNewPicks } from '@/features/scan-config/workflow/selection-cap';
import {
  SelectionCapHint,
  useSelectionCap,
} from '@/features/scan-config/workflow/selection-cap-ui';
import {
  type TWorkflowSchemaSelection,
  WorkflowSchemaSelectionMode,
} from '@/features/scan-config/workflow/workflow-schema-selection';
import {
  type TWorkflowSessionSelectionPayload,
  WorkflowSessionSelectionMode,
} from '@/features/scan-config/workflow/workflow-session-selection';
import { BrowseEntityScope } from '@/features/views/listing/browse-entity';
import { useLatest } from '@/ui/hooks/use-latest';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { Button } from '@/ui/molecules/button';
import { MiniDetailKeepOpenTestId } from '@/ui/segments/mini-detail-view/constants';
import { BrowseLoaderKind } from '@/ui/segments/workflows/browse/browse-config';
import { WorkflowBrowsePrerequisite } from '@/ui/segments/workflows/browse/prerequisite';
import { useWorkflowSelectionConfig } from '@/ui/segments/workflows/browse/use-workflow-selection-config';
import { useWorkflowBreadcrumbState } from '@/ui/segments/workflows/browse/workflow-breadcrumb-context';
import {
  buildScanConfigConfigureHref,
  buildWorkflowHomeHref,
  getEntityMeta,
  getPrimaryConfigurationInput,
  getWorkflowInitialStage,
  WORKFLOW_SESSION_ID_SEARCH_PARAM,
  WORKFLOW_WITHIN_REGION_SEARCH_PARAM,
  WorkflowConfigureRoutingDict,
  WorkflowInitialStageDict,
  workflowHasMultipleSources,
} from '@/ui/segments/workflows/config';
import {
  type IWorkflowConfigurationInput,
  type TActivityValue,
  WorkflowBreadcrumbPhaseDict,
} from '@/ui/segments/workflows/config/types';
import { WorkflowBreadcrumb } from '@/ui/segments/workflows/elements/workflow-breadcrumb';
import { cn } from '@/utils/css-class';
import { resolveExtendedTypeFromPathParamUrl } from '@/utils/url-builder';

import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { EntityCoreIdentifiableNamed } from '@/api/entitycore/types/shared/global';
import type { TWorkspaceSection } from '@/constants';
import type { ServerSideComponentProp, WorkspaceContext } from '@/types/common';
import type { TBrowsePrerequisiteValue } from '@/ui/segments/workflows/browse/browse-config';
import type { KebabCase } from '@/utils/type';

type WorkflowNewBrowsePageProps = {
  activity: TActivityValue;
  section: TWorkspaceSection;
  targetType: TExtendedEntitiesTypeDict;
};

export type TWorkflowBrowseSelectionsByType = Partial<
  Record<TExtendedEntitiesTypeDict, EntityCoreIdentifiableNamed[]>
>;

export function isWorkflowMultiEntityBrowse(opts: {
  selectionConfig: TWorkflowSchemaSelection | null | undefined;
}): boolean {
  const { selectionConfig } = opts;

  if (!selectionConfig) {
    return false;
  }

  const { selectionMode } = selectionConfig;

  return (
    selectionMode === WorkflowSchemaSelectionMode.Multiple ||
    selectionMode === WorkflowSchemaSelectionMode.Grouped
  );
}

export function buildWorkflowBrowseSelectionPayload(opts: {
  activity: TActivityValue;
  selectionConfig: TWorkflowSchemaSelection | null | undefined;
  configurationInputs: readonly IWorkflowConfigurationInput[];
  selectionsByType: TWorkflowBrowseSelectionsByType;
  mergeBrowseSelectionIntoSingleGroup?: boolean;
}): TWorkflowSessionSelectionPayload | null {
  const { activity, selectionConfig, configurationInputs, selectionsByType } = opts;

  const groups = configurationInputs
    .map((input) => ({
      name: input.label,
      items: (selectionsByType[input.type] ?? [])
        .filter((row) => isEntitySelectableForActivity(row, activity))
        .map((row) => ({
          type: input.type,
          id: row.id,
          name: row.name,
        })),
    }))
    .filter((group) => group.items.length > 0);

  if (groups.length === 0) {
    return null;
  }

  if (selectionConfig?.selectionMode === WorkflowSchemaSelectionMode.Grouped) {
    if (opts.mergeBrowseSelectionIntoSingleGroup) {
      return {
        mode: WorkflowSessionSelectionMode.Grouped,
        groups: [
          {
            name: 'Default name',
            items: groups.flatMap((group) => group.items),
          },
        ],
      };
    }

    return { mode: WorkflowSessionSelectionMode.Grouped, groups };
  }

  const items = groups.flatMap((group) => group.items);

  if (items.length === 0) {
    return null;
  }

  if (selectionConfig?.selectionMode === WorkflowSchemaSelectionMode.Single) {
    return { mode: WorkflowSessionSelectionMode.Single, item: items[0] };
  }

  return { mode: WorkflowSessionSelectionMode.List, items };
}

function getBrowseClassNames(isMultiEntityBrowse: boolean) {
  return {
    container: isMultiEntityBrowse
      ? 'h-full max-h-full min-h-0 flex-1 [grid-area:body]'
      : 'h-full max-h-full min-h-0 flex-1 relative [grid-area:body]',
    miniView: isMultiEntityBrowse
      ? 'h-full min-h-0 [grid-area:mini-view] row-span-2 self-stretch'
      : 'h-full min-h-0 [grid-area:mini-view]',
    footer: 'flex shrink-0 justify-end pt-3 [grid-area:footer]',
  };
}

function WorkflowNewBrowsePage({ activity, section, targetType }: WorkflowNewBrowsePageProps) {
  const { push: navigate } = useRouter();
  const { virtualLabId, projectId } = useWorkspace();
  const searchParams = useSearchParams();
  const isWithinRegion = searchParams.get(WORKFLOW_WITHIN_REGION_SEARCH_PARAM) === 'true';
  const { setBreadcrumbState } = useWorkflowBreadcrumbState();
  // confirm prerequisite → swap to the entity browser (lazy chunk + real fetch)
  // startTransition keeps the picker visible until that's ready, avoids an empty page + fallback flash
  const [isConfirmingPrerequisite, startPrerequisiteTransition] = useTransition();
  const [selectionsByType, setSelectionsByType] = useState<TWorkflowBrowseSelectionsByType>({});

  const { workflow, configurationInputs, selectionConfig, isLoading } = useWorkflowSelectionConfig({
    activity,
    targetType,
  });

  const isMultiEntityBrowse = isWorkflowMultiEntityBrowse({ selectionConfig });

  const selectionCountsByType = useMemo(
    () =>
      configurationInputs.reduce<Partial<Record<TExtendedEntitiesTypeDict, number>>>(
        (counts, input) => {
          counts[input.type] =
            selectionsByType[input.type]?.filter((row) =>
              isEntitySelectableForActivity(row, activity)
            ).length ?? 0;
          return counts;
        },
        {}
      ),
    [activity, configurationInputs, selectionsByType]
  );

  const totalSelectedCount = useMemo(
    () => Object.values(selectionCountsByType).reduce((sum, count) => sum + (count ?? 0), 0),
    [selectionCountsByType]
  );

  const maxSelections =
    selectionConfig?.selectionMode === WorkflowSchemaSelectionMode.Multiple
      ? selectionConfig.maxSelections
      : undefined;

  const defaultEntityType = useMemo(() => {
    return (
      getPrimaryConfigurationInput({ activity, targetType })?.type ??
      configurationInputs[0]?.type ??
      (workflow && !workflowHasMultipleSources(workflow) ? workflow.sourceType : null)
    );
  }, [activity, configurationInputs, targetType, workflow]);

  const [selectedEntityType, setSelectedEntityType] = useState<TExtendedEntitiesTypeDict | null>(
    null
  );

  const activeEntityType = selectedEntityType ?? defaultEntityType;

  const activeInput = useMemo(
    () => configurationInputs.find((input) => input.type === activeEntityType),
    [activeEntityType, configurationInputs]
  );

  // prerequisite selections, keyed by a *share key* so prerequisites can be shared or independent:
  //  - shared: entries declaring the same `prerequisite.shareKey` resolve to one key → picked once
  //  - independent: no `shareKey` → keyed by entity type, so each type picks its own
  // `confirmed` drives the loader; `draft` is the in-progress phase-1 selection.
  const [confirmedPrerequisiteByKey, setConfirmedPrerequisiteByKey] = useState<
    Record<string, TBrowsePrerequisiteValue>
  >({});
  const [draftPrerequisiteByKey, setDraftPrerequisiteByKey] = useState<
    Record<string, TBrowsePrerequisiteValue>
  >({});

  const resolvePrerequisiteKey = useCallback(
    (entityType: TExtendedEntitiesTypeDict | null | undefined): string | null => {
      if (!entityType) return null;
      const prerequisite = workflow?.browseConfig?.[entityType]?.prerequisite;
      if (!prerequisite) return null;
      return prerequisite.shareKey ?? entityType;
    },
    [workflow]
  );

  const activeBrowseEntry = activeEntityType
    ? workflow?.browseConfig?.[activeEntityType]
    : undefined;
  const activePrerequisiteConfig = activeBrowseEntry?.prerequisite;
  const activeLoader = activeBrowseEntry?.loader;
  const activePrerequisiteKey = resolvePrerequisiteKey(activeEntityType);
  const confirmedPrerequisite = activePrerequisiteKey
    ? (confirmedPrerequisiteByKey[activePrerequisiteKey] ?? null)
    : null;
  const draftPrerequisite = activePrerequisiteKey
    ? (draftPrerequisiteByKey[activePrerequisiteKey] ?? null)
    : null;
  const showPrerequisitePhase =
    Boolean(activePrerequisiteConfig?.required) && !confirmedPrerequisite;

  const isCustomLoader = activeLoader?.kind === BrowseLoaderKind.Custom;

  // custom loader: list query + matching facets query for the table
  const loaderListQueryFn = useMemo(
    () => (isCustomLoader ? activeLoader.build(confirmedPrerequisite) : undefined),
    [isCustomLoader, activeLoader, confirmedPrerequisite]
  );

  // Warm the lazy listing chunk while the user is on the prerequisite step, so confirming
  // resolves near-instantly instead of waiting on a first-time chunk download. Must name
  // the same module `browse-entity.tsx` lazy-loads, or it warms nothing.
  useEffect(() => {
    if (showPrerequisitePhase) {
      void import('@/features/data-grid/host/browse-entity-grid');
    }
  }, [showPrerequisitePhase]);

  const loaderFacetsQueryFn = useMemo(
    () => (isCustomLoader ? activeLoader.facets?.build(confirmedPrerequisite) : undefined),
    [isCustomLoader, activeLoader, confirmedPrerequisite]
  );

  // when using a custom loader, stash the prerequisite id in the React Query cache key
  // switching prerequisites forces a fresh fetch, so don’t get
  // served stale stuff from the last pick
  // INTERNAL_QUERY_CACHE_PREFIX just tags this as a cache‑key‑only param: it stays in the key but
  // gets stripped before the HTTP request (see api‑client), so the backend never sees it
  const prerequisiteCacheKeyParam = useMemo<Record<string, unknown> | undefined>(
    () =>
      isCustomLoader && confirmedPrerequisite
        ? {
            [`${INTERNAL_QUERY_CACHE_PREFIX}prerequisite_type`]: confirmedPrerequisite.type,
            [`${INTERNAL_QUERY_CACHE_PREFIX}prerequisite_id`]: confirmedPrerequisite.id,
          }
        : undefined,
    [isCustomLoader, confirmedPrerequisite]
  );

  const confirmPrerequisite = useCallback(
    (value: TBrowsePrerequisiteValue) => {
      if (!activePrerequisiteKey) return;
      startPrerequisiteTransition(() => {
        setDraftPrerequisiteByKey((previous) => ({
          ...previous,
          [activePrerequisiteKey]: value,
        }));
        setConfirmedPrerequisiteByKey((previous) => ({
          ...previous,
          [activePrerequisiteKey]: value,
        }));
      });
    },
    [activePrerequisiteKey]
  );

  const handlePrerequisiteContinue = useCallback(() => {
    if (!draftPrerequisite) return;
    confirmPrerequisite(draftPrerequisite);
  }, [draftPrerequisite, confirmPrerequisite]);

  /**
   * handles a prerequisite pick from the phase-1 picker.
   *
   * when {@link TBrowsePrerequisite.autoContinueOnSelect} is set, confirms immediately via
   * `confirmPrerequisite`; otherwise stores the pick in `draftPrerequisiteByKey` until the
   * user clicks Continue.
   *
   * @param value - the selected prerequisite row passed to downstream loaders after confirm.
   */
  const handlePrerequisiteSelect = useCallback(
    (value: TBrowsePrerequisiteValue) => {
      if (!activePrerequisiteKey) return;
      if (activePrerequisiteConfig?.autoContinueOnSelect) {
        confirmPrerequisite(value);
        return;
      }
      setDraftPrerequisiteByKey((previous) => ({
        ...previous,
        [activePrerequisiteKey]: value,
      }));
    },
    [activePrerequisiteKey, activePrerequisiteConfig?.autoContinueOnSelect, confirmPrerequisite]
  );

  /**
   * clears the confirmed prerequisite for the active share key and returns to the picker phase.
   *
   * also drops entity row selections for every configuration input that resolves to the same
   * prerequisite key (shared prerequisites affect multiple entity types), so stale table picks
   * are not carried into a re-selected dataset scope.
   */
  const handlePrerequisiteChange = useCallback(() => {
    if (!activePrerequisiteKey) return;
    setConfirmedPrerequisiteByKey((previous) => {
      const next = { ...previous };
      delete next[activePrerequisiteKey];
      return next;
    });
    const affectedTypes = new Set(
      configurationInputs
        .map((input) => input.type)
        .filter((type) => resolvePrerequisiteKey(type) === activePrerequisiteKey)
    );
    setSelectionsByType((previous) => {
      const next = { ...previous };
      for (const type of affectedTypes) {
        delete next[type];
      }
      return next;
    });
  }, [activePrerequisiteKey, configurationInputs, resolvePrerequisiteKey]);

  const goBack = () => {
    if (activePrerequisiteConfig?.required && confirmedPrerequisite) {
      handlePrerequisiteChange();
      return;
    }
    navigate(
      buildWorkflowHomeHref({
        activity,
        targetType,
        workspace: { virtualLabId, projectId },
      })
    );
  };

  const goBackRef = useLatest(goBack);
  const handleBack = useCallback(() => goBackRef.current(), [goBackRef]);

  const activeSelectedRows = useMemo(
    () => (activeEntityType ? (selectionsByType[activeEntityType] ?? []) : []),
    [activeEntityType, selectionsByType]
  );

  const { isRowSelectable, confirmDisabled } = useSelectionCap({
    selectedRows: activeSelectedRows,
    selectedCount: totalSelectedCount,
    maxSelections,
  });

  const handleRowsSelected = useCallback(
    (rows: EntityCoreIdentifiableNamed[]) => {
      if (!activeEntityType) {
        return;
      }

      setSelectionsByType((previous) => {
        const currentRows = previous[activeEntityType] ?? [];

        if (
          rows.length === currentRows.length &&
          rows.every((row, index) => row.id === currentRows[index]?.id)
        ) {
          return previous;
        }

        const otherSelectedCount = configurationInputs
          .filter((input) => input.type !== activeEntityType)
          .reduce(
            (sum, input) =>
              sum +
              (previous[input.type]?.filter((row) => isEntitySelectableForActivity(row, activity))
                .length ?? 0),
            0
          );

        return {
          ...previous,
          [activeEntityType]: limitNewPicks({
            rows: rows.filter((row) => isEntitySelectableForActivity(row, activity)),
            currentRows,
            room: maxSelections === undefined ? undefined : maxSelections - otherSelectedCount,
          }),
        };
      });
    },
    [activity, activeEntityType, configurationInputs, maxSelections]
  );

  const shouldRedirectToConfigure =
    Boolean(workflow) &&
    !isLoading &&
    getWorkflowInitialStage({ workflow, selection: selectionConfig }) ===
      WorkflowInitialStageDict.Configure;

  useEffect(() => {
    if (!shouldRedirectToConfigure || !workflow) {
      return;
    }

    const sessionId = searchParams.get(WORKFLOW_SESSION_ID_SEARCH_PARAM) ?? undefined;

    navigate(
      buildScanConfigConfigureHref({
        activity,
        targetType,
        workspace: { virtualLabId, projectId },
        sessionId,
        standalone: workflow.configureRouting === WorkflowConfigureRoutingDict.Standalone,
      })
    );
  }, [
    activity,
    navigate,
    projectId,
    searchParams,
    shouldRedirectToConfigure,
    targetType,
    virtualLabId,
    workflow,
  ]);

  // header breadcrumb lives in the layout, not here, push step (prerequisite vs pick entities) +
  // active tab so it can label the trail correctly
  // leaving /new unmounts the provider and wipes state; no need to reset in this effect's cleanup
  useEffect(() => {
    setBreadcrumbState({
      phase:
        showPrerequisitePhase && activePrerequisiteConfig
          ? WorkflowBreadcrumbPhaseDict.Prerequisite
          : WorkflowBreadcrumbPhaseDict.Selection,
      activeEntityType,
      onBack: handleBack,
    });
  }, [
    showPrerequisitePhase,
    activePrerequisiteConfig,
    activeEntityType,
    setBreadcrumbState,
    handleBack,
  ]);

  const handleEntityTypeSelect = useCallback((entityType: TExtendedEntitiesTypeDict) => {
    setSelectedEntityType(entityType);
  }, []);

  const entityTypeSelectorOptions = useMemo(
    () =>
      configurationInputs.map((input) => ({
        label: input.label ?? getEntityMeta(input.type)?.label ?? '',
        value: input.type,
        count: selectionCountsByType[input.type] ?? 0,
      })),
    [configurationInputs, selectionCountsByType]
  );

  const handleConfigureSelected = useCallback(() => {
    const payload = buildWorkflowBrowseSelectionPayload({
      activity,
      selectionConfig,
      configurationInputs,
      selectionsByType,
      mergeBrowseSelectionIntoSingleGroup:
        workflow?.scanConfig?.configureBinding.mergeBrowseSelectionIntoSingleGroup,
    });

    if (!payload) {
      return;
    }

    // carry the confirmed prerequisites, keyed by entity type so the configure-page browse can
    // look one up directly (no share-key logic on the read side) and rebuild the same loader
    const prerequisites = Object.fromEntries(
      configurationInputs.flatMap((input) => {
        const key = resolvePrerequisiteKey(input.type);
        const value = key ? confirmedPrerequisiteByKey[key] : undefined;
        return value
          ? [[input.type, { type: value.type, id: value.id, name: value.row.name }] as const]
          : [];
      })
    );

    navigate(
      buildScanConfigConfigureHref({
        activity,
        targetType,
        workspace: { virtualLabId, projectId },
        selection: Object.keys(prerequisites).length > 0 ? { ...payload, prerequisites } : payload,
        standalone: workflow?.configureRouting === WorkflowConfigureRoutingDict.Standalone,
      })
    );
  }, [
    activity,
    confirmedPrerequisiteByKey,
    configurationInputs,
    navigate,
    projectId,
    resolvePrerequisiteKey,
    selectionConfig,
    selectionsByType,
    targetType,
    virtualLabId,
    workflow?.configureRouting,
    workflow?.scanConfig?.configureBinding.mergeBrowseSelectionIntoSingleGroup,
  ]);

  if (isLoading || shouldRedirectToConfigure) {
    return null;
  }

  if (!workflow || !activeEntityType) {
    return notFound();
  }

  if (
    configurationInputs.length === 0 &&
    selectionConfig?.selectionMode === WorkflowSchemaSelectionMode.None
  ) {
    return notFound();
  }

  // prerequisite phase: the active input requires an prerequisite that hasn't been confirmed yet
  if (showPrerequisitePhase && activePrerequisiteConfig) {
    return (
      <WorkflowBrowsePrerequisite
        prerequisite={activePrerequisiteConfig}
        value={draftPrerequisite}
        onSelect={handlePrerequisiteSelect}
        onContinue={handlePrerequisiteContinue}
        pending={isConfirmingPrerequisite}
      />
    );
  }

  const tableSelectionType = selectionConfig?.tableSelectionType;
  const showEntityTypeSelector = configurationInputs.length > 1;
  // track table row selections whenever the schema enables a checkbox table, regardless of
  // how many configuration inputs exist. single-input multi-select (e.g. EM mesh skeletonization)
  // still needs its picks wired into `selectionsByType` to enable the "Use selection" footer.
  const trackTableSelections = Boolean(tableSelectionType);
  const baseExtraQueryParams = activeInput?.filters ?? workflow.filters;
  const extraQueryParams =
    baseExtraQueryParams || prerequisiteCacheKeyParam
      ? { ...baseExtraQueryParams, ...prerequisiteCacheKeyParam }
      : undefined;
  const browseLayoutClassNames = getBrowseClassNames(isMultiEntityBrowse);

  return (
    <>
      <BrowseEntityScope
        requireMiniDetailView
        requireBrainRegion={workflow.requireSpecies || isWithinRegion}
        requireSpeciesSelector={workflow.requireSpecies || isWithinRegion}
        requireScopeSelector
        allowFilter={workflow.requireFilters}
        framed
        toolbarStart={
          <div
            data-toolbar-breadcrumb
            className="mr-2 flex min-w-0 items-center xl:[&_li>*]:text-lg"
          >
            <WorkflowBreadcrumb />
          </div>
        }
        section={section}
        classNames={{
          container: browseLayoutClassNames.container,
          miniView: browseLayoutClassNames.miniView,
        }}
        dataType={activeEntityType}
        gridDefinitionOverride={activeBrowseEntry?.gridDefinitionOverride}
        extraQueryParams={extraQueryParams}
        listQueryFn={loaderListQueryFn}
        facetsQueryFn={loaderFacetsQueryFn}
        mainTableProps={{
          selectionType: tableSelectionType,
          ...(trackTableSelections
            ? {
                selectedRows: activeSelectedRows,
                onRowsSelected: handleRowsSelected,
                ...(maxSelections === undefined ? {} : { isRowSelectable, hideSelectAll: true }),
              }
            : {}),
        }}
        miniViewProps={{
          section,
          hideUseModelAction: isMultiEntityBrowse,
          workflowTargetType: targetType,
        }}
        requireEntityTypeSelector={{
          options: entityTypeSelectorOptions,
          value: activeEntityType,
          enabled: showEntityTypeSelector,
          onSelect: handleEntityTypeSelect,
        }}
      />
      {isMultiEntityBrowse && (
        <div
          id={MiniDetailKeepOpenTestId.WorkflowUseSelection}
          data-testid={MiniDetailKeepOpenTestId.WorkflowUseSelection}
          className={cn(browseLayoutClassNames.footer, 'items-end gap-3')}
        >
          {confirmedPrerequisite && (
            <div className="mr-auto flex min-w-0 items-center gap-2 text-neutral-5">
              <span>
                {activePrerequisiteConfig?.label}:{' '}
                <strong
                  id="workflow-browse-use-selection-prerequisite-name"
                  title={confirmedPrerequisite.row.name}
                  className="inline-block max-w-64 truncate align-bottom font-bold text-primary-9"
                >
                  {confirmedPrerequisite.row.name}
                </strong>
              </span>
              <Button
                variant="link"
                className="h-8 px-2 underline"
                onClick={handlePrerequisiteChange}
              >
                Change
              </Button>
            </div>
          )}
          {maxSelections !== undefined && (
            <SelectionCapHint
              testId="workflow-browse-selection-cap"
              className="self-center"
              selectedCount={totalSelectedCount}
              maxSelections={maxSelections}
            />
          )}
          <Button
            rounded
            variant="default"
            disabled={confirmDisabled}
            className={cn(
              'h-12 min-w-64 px-10 text-lg font-bold shadow-skmp-s',
              'disabled:bg-neutral-2 disabled:text-neutral-4!'
            )}
            onClick={handleConfigureSelected}
          >
            Use selection {totalSelectedCount > 0 ? `(${totalSelectedCount})` : ''}
          </Button>
        </div>
      )}
    </>
  );
}

export function createWorkflowNewRoutePage(activity: TActivityValue, section: TWorkspaceSection) {
  function Page({
    params,
  }: ServerSideComponentProp<
    WorkspaceContext & { type: KebabCase<TExtendedEntitiesTypeDict> },
    null
  >) {
    const { type } = use(params);
    const { type: targetType } = resolveExtendedTypeFromPathParamUrl({
      pathParam: type,
    });

    return <WorkflowNewBrowsePage activity={activity} section={section} targetType={targetType} />;
  }

  return Page;
}
