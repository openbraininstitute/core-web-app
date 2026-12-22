'use client';

import { useRouter } from '@bprogress/next';
import { useQueryClient } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'motion/react';
import { parseAsString, type SingleParserBuilder, useQueryStates } from 'nuqs';
import { use } from 'react';

import { useDisableElementOverflow } from '@/ui/hooks/use-disable-element-overflow';
import { useNextStepOnboarding, workflowTour } from '@/ui/segments/app-setup/discover-app';
import {
  buildWorkflowStartingPageUrl,
  inferWorkflowStartingPageRemoteSchemaBased,
  WORKFLOW_HOME_QUERY_KEYS,
} from '@/ui/segments/workflows/config';
import { CategoryMenu } from '@/ui/segments/workflows/elements/category-menu';
import { onSelfClick } from '@/ui/segments/workflows/elements/on-self-click';
import { TypesMenu } from '@/ui/segments/workflows/elements/types-menu';
import { WorkflowActivity } from '@/ui/segments/workflows/elements/workflow-activity';

import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { ServerSideComponentProp, WorkspaceContext } from '@/types/common';
import type { TActivityValue } from '@/ui/segments/workflows/config';

export default function Page({ params }: ServerSideComponentProp<WorkspaceContext, null>) {
  useDisableElementOverflow({ id: 'workspace-body' });
  useNextStepOnboarding({ condition: true, tour: workflowTour });

  const { virtualLabId, projectId } = use(params);
  const { push: navigate } = useRouter();
  const queryClient = useQueryClient();

  const [{ activity, entityType }, updateWorkflowState] = useQueryStates(
    {
      activity: parseAsString.withOptions({
        clearOnDefault: false,
        shallow: true,
      }) as SingleParserBuilder<TActivityValue>,
      entityType: parseAsString.withOptions({
        clearOnDefault: false,
        shallow: true,
      }) as SingleParserBuilder<TExtendedEntitiesTypeDict>,
    },
    {
      urlKeys: {
        activity: WORKFLOW_HOME_QUERY_KEYS.activity,
        entityType: WORKFLOW_HOME_QUERY_KEYS.entityType,
      },
    }
  );

  const onSelectCategory = (value: TActivityValue | null) => {
    updateWorkflowState(() => ({ activity: value === activity ? null : value, entityType: null }));
  };

  // On the window itself, around its cards: back to the categories alone. A shortcut for the
  // mouse, as the keyboard has the lit card.
  const onBlankClick = activity
    ? () => updateWorkflowState(() => ({ activity: null, entityType: null }))
    : undefined;

  const onSelectType = async (value: TExtendedEntitiesTypeDict | null) => {
    if (!activity || !value) return;

    const { stage, workflow, schemaSelection } = await inferWorkflowStartingPageRemoteSchemaBased({
      qc: queryClient,
      activity,
      targetType: value,
    });

    navigate(
      buildWorkflowStartingPageUrl({
        activity,
        targetType: value,
        workspace: { virtualLabId, projectId },
        stage,
        workflow,
        schemaSelection,
      })
    );
  };

  return (
    <div className="mr-0 ml-3 flex h-full max-h-[calc(100vh-6rem)] flex-col gap-2.5">
      <AnimatePresence mode="wait">
        <motion.div
          key="workflow-scrollable-selector"
          id="workflow-scrollable-selector"
          data-testid="workflow-scrollable-selector"
          className="border-neutral-2 mr-1 shrink-0 rounded-3xl border bg-white px-4 pt-3 pb-4"
          style={{ willChange: 'opacity' }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{
            duration: 0.2,
            ease: 'easeInOut',
          }}
          onClick={onSelfClick(onBlankClick)}
        >
          <h2 className="text-primary-9 m-0 text-[22px] leading-[32px] font-bold">
            Start a new workflow
          </h2>
          <CategoryMenu
            current={activity}
            onItemClick={onSelectCategory}
            onBlankClick={onBlankClick}
          />
          <AnimatePresence>
            {activity && (
              <motion.div
                initial={{ opacity: 0, height: 0, y: -20 }}
                animate={{ opacity: 1, height: 'auto', y: 0 }}
                exit={{ opacity: 0, height: 0, y: -20 }}
                transition={{
                  duration: 0.4,
                  ease: [0.25, 0.46, 0.45, 0.94],
                  opacity: { duration: 0.2 },
                  height: { duration: 0.3 },
                  y: { duration: 0.3 },
                }}
                className="-mx-4 -mb-5 overflow-hidden px-4 pb-5"
              >
                <TypesMenu
                  category={activity}
                  current={entityType}
                  onItemClick={onSelectType}
                  onBlankClick={onBlankClick}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </AnimatePresence>
      <AnimatePresence mode="wait">
        <motion.div
          key="workflow-activity-content"
          id="workflow-activity-content"
          data-testid="workflow-activity-content"
          className="border-neutral-2 mr-1 h-full min-h-0 rounded-3xl border bg-white px-3 pb-3"
          style={{ willChange: 'opacity' }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{
            duration: 0.2,
            ease: 'easeInOut',
          }}
        >
          <WorkflowActivity />
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
