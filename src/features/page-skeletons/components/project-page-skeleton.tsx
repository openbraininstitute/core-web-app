'use client';

import { usePathname } from 'next/navigation';
import { match, P } from 'ts-pattern';

import { config } from '@/config';
import { WorkspaceMainPages } from '@/constants';
import { BoardSkeleton } from '@/features/logbook/elements/skeletons';
import {
  DataAtlasSkeleton,
  DataBrowseSkeleton,
  DataViewSkeleton,
  SimulationViewSkeleton,
} from '@/features/page-skeletons/components/data-skeletons';
import {
  AssistantSetupSkeleton,
  BackButtonSkeleton,
  HomeSkeletonFrame,
  TutorialsSkeleton,
} from '@/features/page-skeletons/components/home-skeletons';
import {
  LearnSkeleton,
  NotebooksSkeleton,
  NotebookViewSkeleton,
  ReportsSkeleton,
  ShowcaseSkeleton,
} from '@/features/page-skeletons/components/section-skeletons';
import {
  WorkflowConfigureSkeleton,
  WorkflowNewSkeleton,
  WorkflowPanelsSkeleton,
  WorkflowsHomeSkeleton,
} from '@/features/page-skeletons/components/workflow-skeletons';
import { ProcessScanConfigTabs, ScanConfigActivity } from '@/features/scan-config/types';
import { Skeleton } from '@/ui/molecules/skeleton';
import { ActivitiesSkeleton } from '@/ui/segments/project/activities/activities-skeleton';
import { CourseSkeleton } from '@/ui/segments/project/course-skeleton';
import { CreditsSkeleton } from '@/ui/segments/project/credits/credits-skeleton';
import { QuickAccessSkeleton } from '@/ui/segments/project/get-started/elements/quick-access-skeleton';
import { GetStartedCardsSkeleton } from '@/ui/segments/project/get-started/sections/get-started-cards';
import { ProjectTeamSkeleton } from '@/ui/segments/project/team/team-skeleton';
import { getRouteSegmentsAfterWorkspace } from '@/utils/path';

import type { TScanConfigActivity, TScanConfigTabs } from '@/features/scan-config/types';

const REST = P.array(P.string);
const LEGACY_PANELS = P.union('memodel', 'single-neuron-synaptome');
const LIGHT_VIEW = P.union(
  'single-neuron-simulation',
  'single-neuron-synaptome-simulation',
  'emodel-validation-result',
  'simulation-campaign',
  'build-synaptome-campaign',
  'extracellular-recording-array-campaign'
);
const SCAN_CONFIG_TYPE = P.string.regex(/-(simulation|campaign)$/);
const VIEW_ROOT = P.union(WorkspaceMainPages.Data, WorkspaceMainPages.Workflows);
const ACTIVITY = P.when((value: string): value is TScanConfigActivity =>
  Object.values<string>(ScanConfigActivity).includes(value)
);

function activityOf(type: string): TScanConfigActivity {
  return match(type)
    .with(P.string.endsWith('simulation'), () => ScanConfigActivity.Simulate)
    .with(P.string.includes('extraction'), () => ScanConfigActivity.Extract)
    .with(P.string.regex(/simplification|skeletonization/), () => ScanConfigActivity.Process)
    .with(P.string.includes('optimization'), () => ScanConfigActivity.Optimize)
    .with(P.string.includes('validation'), () => ScanConfigActivity.Validate)
    .otherwise(() => ScanConfigActivity.Build);
}

function resultsTabOf(type?: string): TScanConfigTabs | undefined {
  return type?.includes('simplification')
    ? { __activity: ScanConfigActivity.Process, id: ProcessScanConfigTabs.simplifications }
    : undefined;
}

export function PageSkeleton({ segments }: { segments: string[] }) {
  return match(segments)
    .with([], () => (
      <HomeSkeletonFrame className="pr-2">
        <GetStartedCardsSkeleton />
      </HomeSkeletonFrame>
    ))
    .with(['team', ...REST], () => (
      <HomeSkeletonFrame>
        <ProjectTeamSkeleton />
      </HomeSkeletonFrame>
    ))
    .with(['credits', ...REST], () => (
      <HomeSkeletonFrame>
        <CreditsSkeleton />
      </HomeSkeletonFrame>
    ))
    .with(['activities', ...REST], () => (
      <HomeSkeletonFrame className="pr-1.5">
        <ActivitiesSkeleton />
      </HomeSkeletonFrame>
    ))
    .with(['quick-access', ...REST], () => (
      <HomeSkeletonFrame className="pr-2">
        <BackButtonSkeleton />
        <QuickAccessSkeleton />
      </HomeSkeletonFrame>
    ))
    .with(['tutorials', ...REST], () => (
      <HomeSkeletonFrame className="pr-2">
        <TutorialsSkeleton />
      </HomeSkeletonFrame>
    ))
    .with(['ai-assistants', ...REST], () => (
      <HomeSkeletonFrame className="pr-2">
        <AssistantSetupSkeleton />
      </HomeSkeletonFrame>
    ))
    .with([VIEW_ROOT, 'view', LIGHT_VIEW, ...REST], () => <SimulationViewSkeleton />)
    .with([VIEW_ROOT, 'view', SCAN_CONFIG_TYPE, ...REST], ([, , type]) => (
      <WorkflowConfigureSkeleton activity={activityOf(type)} resultsTab={resultsTabOf(type)} />
    ))
    .with([VIEW_ROOT, 'view', ...REST], () => <DataViewSkeleton />)
    .with([WorkspaceMainPages.Data, 'browse', ...REST], () => <DataBrowseSkeleton />)
    .with([WorkspaceMainPages.Data, ...REST], () => <DataAtlasSkeleton />)
    .with([WorkspaceMainPages.Workflows, P.string, 'new', ...REST], ([, , , type]) => (
      <WorkflowNewSkeleton withDatasetStep={type === 'em-synapse-mapping-campaign'} />
    ))
    .with(
      [WorkspaceMainPages.Workflows, P.string, 'configure', LEGACY_PANELS, ...REST],
      ([, activity]) => (
        <WorkflowPanelsSkeleton withTabs={activity === ScanConfigActivity.Simulate} />
      )
    )
    .with(
      [WorkspaceMainPages.Workflows, ACTIVITY, 'configure', ...REST],
      ([, activity, , type]) => (
        <WorkflowConfigureSkeleton activity={activity} resultsTab={resultsTabOf(type)} />
      )
    )
    .with([WorkspaceMainPages.Workflows, ...REST], () => <WorkflowsHomeSkeleton />)
    .with([WorkspaceMainPages.Notebooks, 'view', ...REST], () => <NotebookViewSkeleton />)
    .with([WorkspaceMainPages.Notebooks, ...REST], () => <NotebooksSkeleton />)
    .with([WorkspaceMainPages.Reports, 'obi-showcase', P.string, ...REST], () => (
      <ShowcaseSkeleton />
    ))
    .with([WorkspaceMainPages.Reports, ...REST], () => <ReportsSkeleton />)
    .with([P.union(WorkspaceMainPages.Learn, 'help'), ...REST], () => <LearnSkeleton />)
    .with([WorkspaceMainPages.Logbook, ...REST], ([, logId]) => (
      <BoardSkeleton withLog={logId !== undefined} />
    ))
    .with(['course', ...REST], () => <CourseSkeleton />)
    .otherwise(() => (
      <div className="h-full px-3">
        <Skeleton className="h-full w-full rounded-2xl" />
      </div>
    ));
}

export function ProjectPageSkeleton() {
  const segments = getRouteSegmentsAfterWorkspace(usePathname(), config.ROOT_ROUTE);

  return (
    <div className="h-full" data-testid="project-page-skeleton" aria-busy="true">
      <PageSkeleton segments={segments} />
    </div>
  );
}
