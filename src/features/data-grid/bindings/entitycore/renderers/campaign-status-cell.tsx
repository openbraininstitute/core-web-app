'use client';

import { useQuery } from '@tanstack/react-query';
import { Popover } from 'antd';
import { useState } from 'react';

import { ActivityStatus } from '@/api/entitycore/types/shared/activity';
import {
  rows as fetchCampaignScanRows,
  status as fetchCampaignStatus,
} from '@/entity-configuration/domain/simulation/simulation-campaign';
import { CampaignScanCards } from '@/features/data-grid/bindings/entitycore/renderers/campaign-scan-cards';
import { EMPTY_PLACEHOLDER } from '@/features/data-grid/renderers/aggrid/empty-cell';
import { TASK_STATUS_POLL_INTERVAL_MS } from '@/features/task-runner/constants';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { keyBuilderWorkflowStatus } from '@/ui/use-query-keys/workflow-status';

import {
  aggregateCampaignStatus,
  CampaignStatusBadge,
  CampaignStatusBadgeSkeleton,
  CampaignStatusCounts,
  getCampaignStatusBreakdown,
} from './campaign-status-badge';

import type { ReactNode } from 'react';
import type { ICellRendererProps } from '@/features/data-grid/react';

/** Cell-renderer registry key for the campaign/simulation aggregated status cell. */
export const CAMPAIGN_STATUS_RENDERER = 'campaignStatus';

const ACTIVE_STATUSES = [ActivityStatus.PENDING, ActivityStatus.RUNNING];

/**
 * Props for the status-badge popover. Both data sources are injected, so one cell serves
 * any campaign/activity type. Supply exactly one status source — `statusCountMap` (sync)
 * or `fetchStatus` (async, polled). `fetchScanRows` is optional; without it the cell is
 * a plain badge with no popover, and its rows must be in the loose
 * `{ id, name, status, scan_parameters }` shape.
 */
export interface ICampaignStatusBadgePopoverProps {
  /** Pre-resolved aggregated status counts (SYNC sources). Wins over {@link fetchStatus}. */
  statusCountMap?: Map<ActivityStatus, number>;
  /** Async status fetcher, polled while a member is PENDING/RUNNING (ASYNC sources). */
  fetchStatus?: () => Promise<Map<ActivityStatus, number>>;
  /**
   * Seed for the async poll (ASYNC sources): status already resolved by the list query, so the
   * first render uses it and no fetch runs on mount. Polling still starts on the interval while a
   * member is PENDING/RUNNING. Ignored when {@link statusCountMap} is set.
   */
  initialStatusCountMap?: Map<ActivityStatus, number>;
  /**
   * When the seed came from the list query (ASYNC sources), its `dataUpdatedAt`, so React Query
   * ages the seed by the list's freshness rather than treating it as fetched just now. Omitted (or
   * with no seed) the seed is treated as stale, so the cell refetches on mount: that keeps a stale
   * cached listing from pinning the badge to an outdated status until the cell remounts.
   */
  initialStatusUpdatedAt?: number;
  /** React-Query key for the status poll (ASYNC sources). */
  statusQueryKey?: ReadonlyArray<unknown>;
  /** Lazily-invoked (on first popover open) scan-rows fetcher; loose card row shape. */
  fetchScanRows?: () => Promise<unknown[]>;
  /** React-Query key for the scan fetch. */
  scanQueryKey?: ReadonlyArray<unknown>;
  /** Popover heading, e.g. `"{name} execution status"`. */
  title?: string;
  /** Where a scan card leads, by its id: the run itself in its campaign's results. */
  cardHref?: (id: string) => string | null;
  /** Gate the status poll (ASYNC sources). Default: true. */
  enabled?: boolean;
}

/** "Status" cell renderer for the simulation-campaign listings. */
export function CampaignStatusCell({
  row,
}: ICellRendererProps<{ id?: string | null; name?: string | null }>): ReactNode {
  const campaignId = row?.id ?? undefined;
  if (!campaignId) return <span className="text-gray-300">{EMPTY_PLACEHOLDER}</span>;
  return <SimulationCampaignStatusCell campaignId={campaignId} simName={row?.name ?? undefined} />;
}

/** Wires `useWorkspace` and the simulation-campaign fetchers into the shared popover. */
function SimulationCampaignStatusCell({
  campaignId,
  simName,
}: {
  campaignId: string;
  simName?: string;
}): ReactNode {
  const { virtualLabId, projectId } = useWorkspace();
  const workspace = { virtualLabId, projectId };
  const enabled = Boolean(campaignId && virtualLabId && projectId);

  return (
    <CampaignStatusBadgePopover
      fetchStatus={() => fetchCampaignStatus({ id: campaignId, context: workspace })}
      statusQueryKey={keyBuilderWorkflowStatus.campaign(campaignId, workspace)}
      enabled={enabled}
      fetchScanRows={() => fetchCampaignScanRows({ id: campaignId, context: workspace })}
      scanQueryKey={keyBuilderWorkflowStatus.scanRows(campaignId, workspace)}
      title={`${simName ?? 'Simulation'} execution status`}
    />
  );
}

/**
 * Aggregated status badge with a hover popover of scan-parameter cards. A sync
 * `statusCountMap` renders immediately; `fetchStatus` is polled while a member is
 * PENDING/RUNNING and shows a skeleton until the first result. Scan rows are fetched
 * lazily on first popover open.
 */
export function CampaignStatusBadgePopover({
  statusCountMap: providedMap,
  fetchStatus,
  initialStatusCountMap,
  initialStatusUpdatedAt,
  statusQueryKey,
  fetchScanRows,
  scanQueryKey,
  title,
  cardHref,
  enabled = true,
}: ICampaignStatusBadgePopoverProps): ReactNode {
  const [open, setOpen] = useState(false);
  const hasProvidedMap = providedMap !== undefined;
  const isAsync = !hasProvidedMap && Boolean(fetchStatus);

  // Always called (rules of hooks); disabled for sync sources so it never fetches.
  const { data: fetchedMap, isLoading } = useQuery({
    queryKey: statusQueryKey ?? ['campaign-status', title],
    queryFn: () =>
      fetchStatus ? fetchStatus() : Promise.resolve(new Map<ActivityStatus, number>()),
    enabled: isAsync && enabled,
    // Seeded from the list query so the first render has a status instead of a skeleton. The seed
    // is aged by the list's `dataUpdatedAt` (0 when unknown), so a stale cached listing is treated
    // as stale here too and refetches on mount, instead of pinning the badge to an outdated status
    // until the cell remounts. `refetchInterval` is independent of staleness, so active rows still
    // poll; finished rows that are already fresh neither poll nor refetch.
    initialData: initialStatusCountMap,
    initialDataUpdatedAt: initialStatusCountMap ? (initialStatusUpdatedAt ?? 0) : undefined,
    staleTime: initialStatusCountMap ? TASK_STATUS_POLL_INTERVAL_MS : 0,
    refetchInterval: (query) => {
      const values = Array.from(query.state.data?.keys() ?? []);
      return values.some((value) => ACTIVE_STATUSES.includes(value))
        ? TASK_STATUS_POLL_INTERVAL_MS
        : false;
    },
  });

  const {
    data: scanRows,
    isLoading: scanLoading,
    error: scanError,
  } = useQuery({
    queryKey: scanQueryKey ?? keyBuilderWorkflowStatus.scanRowsByTitle(title),
    queryFn: () => (fetchScanRows ? fetchScanRows() : Promise.resolve([] as unknown[])),
    enabled: Boolean(fetchScanRows) && open,
    staleTime: 30_000,
  });

  const statusCountMap = hasProvidedMap ? providedMap : fetchedMap;

  if (isAsync && (isLoading || !statusCountMap)) {
    return <CampaignStatusBadgeSkeleton />;
  }

  const breakdown = getCampaignStatusBreakdown(statusCountMap);
  const headline = aggregateCampaignStatus(statusCountMap);
  const count = breakdown.reduce((sum, bucket) => sum + bucket.count, 0);

  const badge =
    breakdown.length > 1 ? (
      <CampaignStatusCounts breakdown={breakdown} />
    ) : (
      <CampaignStatusBadge status={headline} count={count} fixedWidth />
    );

  if (!fetchScanRows) {
    return <div className="flex w-full items-center justify-center">{badge}</div>;
  }

  return (
    <div className="flex w-full items-center justify-center">
      <Popover
        trigger="hover"
        placement="bottomRight"
        mouseEnterDelay={0.15}
        mouseLeaveDelay={0.2}
        open={open}
        onOpenChange={setOpen}
        destroyOnHidden
        classNames={{ root: '[&_.ant-popover-inner]:p-2!' }}
        content={
          <CampaignScanCards
            records={scanRows}
            title={title}
            loading={scanLoading}
            error={scanError}
            cardHref={cardHref}
          />
        }
      >
        <button type="button" className="inline-flex cursor-default border-0 bg-transparent p-0">
          {badge}
        </button>
      </Popover>
    </div>
  );
}
