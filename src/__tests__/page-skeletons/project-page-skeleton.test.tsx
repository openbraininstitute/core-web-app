import { describe, expect, it } from 'vitest';

import { BoardSkeleton } from '@/features/logbook/elements/skeletons';
import {
  DataAtlasSkeleton,
  DataBrowseSkeleton,
  DataViewSkeleton,
  SimulationViewSkeleton,
} from '@/features/page-skeletons/components/data-skeletons';
import { HomeSkeletonFrame } from '@/features/page-skeletons/components/home-skeletons';
import { PageSkeleton } from '@/features/page-skeletons/components/project-page-skeleton';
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
    ['data/view/single-neuron-simulation/id', SimulationViewSkeleton],
    ['data/view/single-neuron-synaptome-simulation/id', SimulationViewSkeleton],
    ['data/view/emodel-validation-result/id', SimulationViewSkeleton],
    ['workflows/view/simulation-campaign/id', SimulationViewSkeleton],
    ['data/view/single-neuron-circuit-simulation/id', WorkflowConfigureSkeleton],
    ['workflows', WorkflowsHomeSkeleton],
    ['workflows/view/cell-morphology/id', DataViewSkeleton],
    ['workflows/simulate/new/me-model-circuit-simulation', WorkflowNewSkeleton],
    ['workflows/build/configure/memodel-build-campaign/id', WorkflowConfigureSkeleton],
    ['workflows/simulate/configure/memodel/id', WorkflowPanelsSkeleton],
    ['notebooks', NotebooksSkeleton],
    ['notebooks/view/analysis-notebook-template/id', NotebookViewSkeleton],
    ['reports', ReportsSkeleton],
    ['reports/obi-showcase', ReportsSkeleton],
    ['reports/obi-showcase/slug', ShowcaseSkeleton],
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

  it('draws the dataset cards of the workflow that starts with a dataset', () => {
    const withDatasetStep = (type: string) =>
      pick(`workflows/build/new/${type}`).props.withDatasetStep;
    expect(withDatasetStep('em-synapse-mapping-campaign')).toBe(true);
    expect(withDatasetStep('memodel-build-campaign')).toBe(false);
  });

  it('draws the tabs of the old simulate pages only', () => {
    expect(pick('workflows/simulate/configure/memodel/id').props.withTabs).toBe(true);
    expect(pick('workflows/build/configure/single-neuron-synaptome').props.withTabs).toBe(false);
  });

  it('passes the workflow activity to the configure skeleton', () => {
    expect(pick('workflows/simulate/configure/circuit-simulation/id').props.activity).toBe(
      'simulate'
    );
  });

  it.each([
    ['small-microcircuit-simulation', 'simulate'],
    ['circuit-extraction-campaign', 'extract'],
    ['efeature-extraction-campaign', 'extract'],
    ['skeletonization-campaign', 'process'],
    ['circuit-simplification-campaign', 'process'],
    ['emodel-optimization-campaign', 'optimize'],
    ['emodel-validation-campaign', 'validate'],
    ['memodel-build-campaign', 'build'],
    ['em-synapse-mapping-campaign', 'build'],
  ])('names the results tab of a %s view after its activity', (type, activity) => {
    expect(pick(`data/view/${type}/id`).props.activity).toBe(activity);
  });

  it('names a simplification results tab after simplifications', () => {
    expect(pick('data/view/circuit-simplification-campaign/id').props.resultsTab.id).toBe(
      'simplifications'
    );
    expect(pick('data/view/skeletonization-campaign/id').props.resultsTab).toBeUndefined();
  });
});
