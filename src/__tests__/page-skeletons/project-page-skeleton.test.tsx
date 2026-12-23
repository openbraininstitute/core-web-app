import { describe, expect, it } from 'vitest';

import { BoardSkeleton } from '@/features/logbook/elements/skeletons';
import {
  DataAtlasSkeleton,
  DataBrowseSkeleton,
  DataViewSkeleton,
} from '@/features/page-skeletons/components/data-skeletons';
import { HomeSkeletonFrame } from '@/features/page-skeletons/components/home-skeletons';
import { PageSkeleton } from '@/features/page-skeletons/components/project-page-skeleton';
import {
  LearnSkeleton,
  NotebooksSkeleton,
  NotebookViewSkeleton,
  ReportsSkeleton,
} from '@/features/page-skeletons/components/section-skeletons';
import {
  WorkflowConfigureSkeleton,
  WorkflowNewSkeleton,
  WorkflowPanelsSkeleton,
  WorkflowsHomeSkeleton,
} from '@/features/page-skeletons/components/workflow-skeletons';
import { CourseSkeleton } from '@/ui/segments/project/course-skeleton';

const pick = (path: string) => PageSkeleton({ segments: path.split('/').filter(Boolean) });

describe('PageSkeleton', () => {
  it.each([
    ['', HomeSkeletonFrame],
    ['team', HomeSkeletonFrame],
    ['credits', HomeSkeletonFrame],
    ['activities', HomeSkeletonFrame],
    ['quick-access/data', HomeSkeletonFrame],
    ['tutorials', HomeSkeletonFrame],
    ['ai-assistants/claude', HomeSkeletonFrame],
    ['data', DataAtlasSkeleton],
    ['data/browse/entity/cell-morphology', DataBrowseSkeleton],
    ['data/view/cell-morphology/id', DataViewSkeleton],
    ['data/view/single-neuron-simulation/id', DataViewSkeleton],
    ['data/view/circuit-simulation-campaign/id', WorkflowConfigureSkeleton],
    ['workflows', WorkflowsHomeSkeleton],
    ['workflows/view/cell-morphology/id', DataViewSkeleton],
    ['workflows/simulate/new/me-model-circuit-simulation', WorkflowNewSkeleton],
    ['workflows/build/configure/memodel-build-campaign/id', WorkflowConfigureSkeleton],
    ['workflows/simulate/configure/memodel/id', WorkflowPanelsSkeleton],
    ['notebooks', NotebooksSkeleton],
    ['notebooks/view/analysis-notebook-template/id', NotebookViewSkeleton],
    ['reports', ReportsSkeleton],
    ['learn', LearnSkeleton],
    ['help', LearnSkeleton],
    ['logbook', BoardSkeleton],
    ['course', CourseSkeleton],
    ['course-not-started', 'div'],
  ])('draws the skeleton of the page at "%s"', (path, type) => {
    expect(pick(path).type).toBe(type);
  });

  it('opens the log beside the board only when the path names one', () => {
    expect(pick('logbook').props.withLog).toBe(false);
    expect(pick('logbook/log-1').props.withLog).toBe(true);
  });

  it('passes the workflow activity to the configure skeleton', () => {
    expect(pick('workflows/simulate/configure/circuit-simulation/id').props.activity).toBe(
      'simulate'
    );
  });
});
