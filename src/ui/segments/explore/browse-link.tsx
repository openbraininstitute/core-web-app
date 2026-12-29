'use client';

import { PlusOutlined, WarningOutlined } from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { kebabCase, snakeCase } from 'es-toolkit/compat';
import { useAtomValue } from 'jotai';
import { useParams, usePathname, useSearchParams } from 'next/navigation';
import { match, P } from 'ts-pattern';

import {
  dataBrowseListingUsesBrainRegionHierarchy,
  type TExtendedEntitiesTypeDict,
} from '@/api/entitycore/types/extended-entity-type';
import { BrainRegionDirection } from '@/api/entitycore/types/shared/request';
import { userJourneyTracker } from '@/components/explore-section/Literature/user-journey';
import { config } from '@/config';
import { getEntityByExtendedType } from '@/entity-configuration/domain/helpers';
import { speciesSelectionModeAtom } from '@/features/brain-region-hierarchy/context';
import { SpeciesSelectionMode } from '@/features/brain-region-hierarchy/types';
import {
  savedListingParams,
  useSavedListingFilters,
} from '@/features/data-grid/saved-listing-filters';
import { useWarmFirstRows } from '@/features/views/listing/hooks/use-warm-first-rows';
import { listingInstanceId } from '@/features/views/listing/variants/scope-listing';
import { useDefaultBreakpoint } from '@/ui/hooks/create-break-point';
import { useTableQueryCount } from '@/ui/hooks/use-table-query-count';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { Button } from '@/ui/molecules/button';
import { HoverPrefetchLink } from '@/ui/molecules/hover-prefetch-link';
import { Skeleton } from '@/ui/molecules/skeleton';
import { makeSelectContributionEntityClickEvent } from '@/ui/segments/contribute/event';
import { useDataNav } from '@/ui/segments/explore/data-nav-context';
import { getEntityTypeFromUrlOnEntityScope } from '@/ui/segments/explore/helpers';
import { keyBuilder } from '@/ui/use-query-keys/data';
import { cn } from '@/utils/css-class';
import { formatCount } from '@/utils/format';
import { getWorkspaceScopeFilters } from '@/utils/workspace-scope';

import type { MouseEvent, ReactNode } from 'react';
import type { EntityCoreResponse } from '@/api/entitycore/types/shared/response';
import type { TWorkspaceScope } from '@/constants';
import type { TSavedListingFilters } from '@/features/data-grid/saved-listing-filters';
import type { IListingVariant } from '@/features/views/listing/variants/types';
import type { WorkspaceContext } from '@/types/common';

function buildDataUrl({
  virtualLabId,
  projectId,
  extendedType,
  variant,
}: WorkspaceContext & {
  extendedType: TExtendedEntitiesTypeDict;
  variant?: IListingVariant;
}) {
  const base = `${config.ROOT_ROUTE}/${virtualLabId}/${projectId}/data/browse/entity/${kebabCase(extendedType)}`;
  return variant ? `${base}/${variant.slug}` : base;
}

type BrowseLinkContentProps = {
  isLoading: boolean;
  isUploadable?: boolean;
  extendedType: TExtendedEntitiesTypeDict;
  title: string;
  count: ReactNode;
  href: string;
  legacy?: boolean;
  /** whether this row is the current listing */
  active: boolean;
  testIdKey: string;
  onNavigate?: (event: MouseEvent<HTMLElement>) => void;
  onIntent?: () => void;
  /** renders the row as a button: the host opens the listing itself, so there is no route to link (or prefetch) */
  asButton?: boolean;
};

export function BrowseLinkContent({
  isLoading,
  isUploadable,
  extendedType,
  title,
  count,
  href,
  legacy,
  active,
  testIdKey,
  onNavigate,
  onIntent,
  asButton,
}: BrowseLinkContentProps) {
  const breakpoint = useDefaultBreakpoint();
  const searchParams = useSearchParams();
  const onContribute = () =>
    makeSelectContributionEntityClickEvent({
      display: true,
      entityType: extendedType,
      sessionId: crypto.randomUUID(),
    });
  const onClick = (event: MouseEvent<HTMLElement>) => {
    onNavigate?.(event);
    userJourneyTracker.registerArtifactClick(title);
  };

  const rowClassName = 'flex! w-full min-w-0 items-center justify-between! gap-2';
  const label = (
    <>
      {/*
        Superseded types drop to normal weight, matching the workflow menus — the count
        keeps its own weight rules, since it is data rather than part of the label.
      */}
      <span className={cn('min-w-0 truncate text-current', legacy ? 'font-normal' : 'font-bold')}>
        {title}
      </span>
      <span
        className={cn('text-neutral-4 group-hover:text-label shrink-0 text-sm font-light', {
          'text-white': active,
        })}
      >
        {isLoading ? (
          <span
            data-testid={`entity-link-counter-loading-${testIdKey}`}
            className="flex items-center justify-center gap-1"
          >
            <Skeleton className="h-3 w-5 rounded-full" />
            <span className="text-neutral-2 font-light">of</span>
            <Skeleton className="h-3 w-5 rounded-full" />
          </span>
        ) : (
          count
        )}
      </span>
    </>
  );

  return (
    <div className="group flex w-full items-center justify-center gap-0">
      <div className="flex w-full min-w-0 items-center">
        <div className="relative flex w-full min-w-0 items-center">
          <Button
            asChild
            rounded
            key={`counter-${testIdKey}`}
            id={`counter-${testIdKey}`}
            data-testid={`entity-link-counter-${testIdKey}`}
            variant="outline"
            size="lg"
            className="group w-full min-w-0 shrink grow border-none text-base"
            active={active}
            aria-current={active ? 'page' : undefined}
            onClick={onClick}
          >
            {asButton ? (
              <button type="button" className={rowClassName}>
                {label}
              </button>
            ) : (
              <HoverPrefetchLink
                href={{
                  pathname: href,
                  query: searchParams.toString(),
                }}
                className={rowClassName}
                onlyOnHover
                onIntent={onIntent}
              >
                {label}
              </HoverPrefetchLink>
            )}
          </Button>
        </div>
        {isUploadable && (
          <div
            className={cn(
              'pointer-events-none flex w-0 origin-left scale-95 items-center opacity-0',
              'transition-[width,opacity,transform] duration-200 ease-out-expo',
              'group-focus-within:pointer-events-auto group-focus-within:w-auto group-focus-within:scale-100 group-focus-within:opacity-100',
              'group-hover:pointer-events-auto group-hover:w-auto group-hover:scale-100 group-hover:opacity-100'
            )}
          >
            <Button
              rounded
              variant="outline"
              aria-label={`Upload ${title}`}
              className={cn(
                'border-neutral-2 hover:bg-primary-9 hover:border-primary-9 ml-2',
                'h-12 w-12! bg-transparent p-0 shadow-sm hover:text-white',
                'transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.95]',
                { 'h-10! w-10!': breakpoint === 'l' },
                { 'h-12! w-12!': breakpoint === 'xl' }
              )}
              onClick={onContribute}
            >
              <PlusOutlined />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

type Props = {
  extendedType: TExtendedEntitiesTypeDict;
  scope: TWorkspaceScope;
  currentBrainRegionId?: string;
  hierarchyId?: string;
  defaultBrainRegionId?: string;
  enabled: boolean;
  /** renders this row as a variant of `extendedType` */
  variant?: IListingVariant;
  /** runs synchronously on click, before navigation */
  onClick?: (event: MouseEvent<HTMLElement>) => void;
};

function buildQuery({
  virtualLabId,
  projectId,
  hierarchyId,
  brainRegionId,
  scope,
  extendedType,
  applyBrainRegionFilter,
  variant,
  savedFilters,
}: WorkspaceContext & {
  hierarchyId: string;
  brainRegionId: string;
  scope: TWorkspaceScope;
  extendedType: TExtendedEntitiesTypeDict;
  applyBrainRegionFilter: boolean;
  variant?: IListingVariant;
  savedFilters?: TSavedListingFilters | null;
}) {
  const brainRegionQuery =
    applyBrainRegionFilter && brainRegionId
      ? {
          within_brain_region_brain_region_id: brainRegionId,
          within_brain_region_direction: BrainRegionDirection.ASCENDANTS_AND_DESCENDANTS,
        }
      : {};
  const query = {
    withFacets: false,
    context: {
      virtualLabId,
      projectId,
    },
    filters: {
      page: 1,
      page_size: 0,
      ...brainRegionQuery,
      // a sub-item counts only its own slice
      ...variant?.params,
      ...getWorkspaceScopeFilters(scope, { virtualLabId, projectId }),
    },
  };

  const queryKey = keyBuilder.dataCountPerEntity({
    virtualLabId,
    projectId,
    extendedEntityType: extendedType,
    brainRegionId,
    hierarchyId,
    scope,
    variantSlug: variant?.slug,
    savedFilters,
  });

  return { query, queryKey };
}

async function resolveEntityCount({
  query: baseQuery,
  entity,
  extendedType,
  savedFilters,
  variant,
}: {
  query: ReturnType<typeof buildQuery>['query'];
  entity: ReturnType<typeof getEntityByExtendedType>;
  extendedType: TExtendedEntitiesTypeDict;
  savedFilters?: TSavedListingFilters | null;
  variant?: IListingVariant;
}) {
  if (!entity) return undefined;
  const saved = await savedListingParams(
    extendedType,
    savedFilters,
    variant,
    baseQuery.context.projectId
  );
  // the pinned params win over the user's, as in the grid's request
  const query = { ...baseQuery, filters: { ...saved, ...baseQuery.filters } };
  if (entity.api.query.count) return entity.api.query.count(query);
  const response = await entity.api.query.list?.(query);
  return (response as EntityCoreResponse<unknown> | undefined)?.pagination?.total_items;
}

export function BrowseLink({
  scope,
  enabled,
  extendedType,
  hierarchyId,
  currentBrainRegionId,
  defaultBrainRegionId,
  variant,
  onClick,
}: Props) {
  const { virtualLabId, projectId } = useWorkspace();
  const pathname = usePathname();
  const { type, variant: variantSlug } = useParams<{ type?: string; variant?: string }>();
  const speciesSelectionMode = useAtomValue(speciesSelectionModeAtom);
  const isAllMode = speciesSelectionMode === SpeciesSelectionMode.All;
  const warmFirstRows = useWarmFirstRows();

  const entity = getEntityByExtendedType({ type: extendedType });
  const href = buildDataUrl({ virtualLabId, projectId, extendedType, variant });
  const testIdKey = variant ? `${extendedType}-${variant.slug}` : extendedType;

  const nav = useDataNav();
  const activeEntityType = nav
    ? nav.dataType
    : snakeCase(type ?? getEntityTypeFromUrlOnEntityScope(pathname) ?? '');
  const activeVariantSlug = nav ? nav.variantSlug : variantSlug;
  const isActiveEntity = activeEntityType === extendedType && activeVariantSlug === variant?.slug;

  const { stateKey, count: tableCount } = useTableQueryCount({
    extendedType,
    scope,
    workspace: { virtualLabId, projectId },
    isActiveEntity,
    instanceId: listingInstanceId(nav?.instanceId, variant),
  });

  // the listing's filters outlive its grid, so the count must not drop them on navigation
  const savedFilters = useSavedListingFilters(stateKey);

  const scopesListingByBrainRegion = dataBrowseListingUsesBrainRegionHierarchy(extendedType);

  // fallback count query: used when this entity type is NOT the active table entity
  const fallbackQuery = buildQuery({
    virtualLabId,
    projectId,
    hierarchyId: hierarchyId ?? '',
    brainRegionId: currentBrainRegionId ?? '',
    scope,
    extendedType,
    applyBrainRegionFilter: scopesListingByBrainRegion,
    variant,
    savedFilters,
  });

  // root count query: always fetch results (unfiltered total)
  const rootQuery = buildQuery({
    virtualLabId,
    projectId,
    hierarchyId: hierarchyId ?? '',
    brainRegionId: defaultBrainRegionId ?? '',
    scope,
    extendedType,
    applyBrainRegionFilter: scopesListingByBrainRegion,
    variant,
  });

  const brainRegionDependentFetch =
    !scopesListingByBrainRegion || isAllMode || !!currentBrainRegionId;
  const brainRegionDependentRootFetch =
    !scopesListingByBrainRegion || isAllMode || !!defaultBrainRegionId;

  const {
    isLoading: loadingFallback,
    data: fallbackData,
    isError: isFallbackError,
  } = useQuery<number | undefined>({
    queryKey: fallbackQuery.queryKey,
    queryFn: () =>
      resolveEntityCount({
        query: fallbackQuery.query,
        entity,
        extendedType,
        savedFilters,
        variant,
      }),
    // waits for storage to be read: an unfiltered count fetched during hydration is thrown away
    enabled:
      enabled &&
      savedFilters !== undefined &&
      brainRegionDependentFetch &&
      (!isActiveEntity || tableCount == null),
    staleTime: Infinity,
  });

  const {
    isLoading: loadingRoot,
    data: root,
    isError: isRootError,
  } = useQuery<number | undefined>({
    queryKey: rootQuery.queryKey,
    queryFn: () => resolveEntityCount({ query: rootQuery.query, entity, extendedType }),
    enabled: enabled && brainRegionDependentRootFetch,
    staleTime: Infinity,
  });

  const resolvedCount = isActiveEntity ? (tableCount ?? fallbackData) : fallbackData;
  const loadingCurrent = isActiveEntity ? false : loadingFallback;
  const count = resolvedCount;
  const isCurrentError = isActiveEntity ? false : isFallbackError;
  const isLoading = loadingCurrent && loadingRoot && resolvedCount == null;

  const countRenderer = match({
    isCurrentError,
    count,
    rootCount: root,
    isRootError,
    enabled,
    loadingCurrent,
    loadingRoot,
  })
    .with(
      { isLoading: false, enabled: true, rootCount: P.number, count: P.number },
      ({ count: current, rootCount: total }) => (
        <span
          className="flex items-center justify-center gap-1"
          title={`${current.toLocaleString()} of ${total.toLocaleString()}`}
        >
          <span>{formatCount(current)}</span>
          <span className="opacity-70">of</span>
          <span>{formatCount(total)}</span>
        </span>
      )
    )
    .with(P.union({ isCurrentError: true }, { isRootError: true }), () => {
      return <WarningOutlined className="text-warning" />;
    })
    .with({ enabled: false }, () => (
      <span className="flex items-center justify-center gap-1">
        <span>0</span>
        <span className="opacity-70">of</span>
        <span>0</span>
      </span>
    ))
    .with({ enabled: true }, () => (
      <span className="flex items-center justify-center gap-1">
        <span>
          {count != null ? (
            formatCount(count)
          ) : (
            <Skeleton
              data-testid={`entity-link-counter-loading-current-${testIdKey}`}
              className="inline-block h-3 w-5 rounded-full align-middle"
            />
          )}
        </span>
        <span className="opacity-70">of</span>
        <span>
          {root != null ? (
            formatCount(root)
          ) : (
            <Skeleton
              data-testid={`entity-link-counter-loading-root-${testIdKey}`}
              className="inline-block h-3 w-5 rounded-full align-middle"
            />
          )}
        </span>
      </span>
    ))
    .otherwise(() => null);

  if (!entity) return null;
  return (
    <BrowseLinkContent
      key={`${href.replace('/', '-')}`}
      {...{
        extendedType,
        href,
        isLoading,
        active: isActiveEntity,
        onNavigate: nav ? () => nav.onListingChange(extendedType, variant) : onClick,
        onIntent: variant
          ? undefined
          : () =>
              warmFirstRows(extendedType, {
                mode: speciesSelectionMode,
                brainRegionId: currentBrainRegionId,
              }),
        asButton: Boolean(nav),
        testIdKey,
        isUploadable: !nav && entity?.isContributable && !variant,
        title: variant?.label ?? entity?.title,
        legacy: entity?.legacy,
        count: countRenderer,
      }}
    />
  );
}
