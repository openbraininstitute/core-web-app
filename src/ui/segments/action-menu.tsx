'use client';

import {
  CheckCircleOutlined,
  CheckOutlined,
  CopyOutlined,
  DownloadOutlined,
  ExperimentOutlined,
  ExportOutlined,
  LoadingOutlined,
  SyncOutlined,
  ThunderboltOutlined,
  ToolOutlined,
} from '@ant-design/icons';
import { useMutation } from '@tanstack/react-query';
import { useAtom } from 'jotai';
import { notFound, useRouter } from 'next/navigation';
import { useMemo } from 'react';

import {
  ExtendedEntitiesTypeDict,
  type TExtendedEntitiesTypeDict,
} from '@/api/entitycore/types/extended-entity-type';
import { useAppNotification } from '@/components/notification';
import { type TViewVariant, ViewVariant, WorkflowActivityDictValue } from '@/constants';
import { getEntityByExtendedType } from '@/entity-configuration/domain/helpers';
import { getWorkflowLifecycleBlockReason } from '@/entity-configuration/domain/workflow-lifecycle-eligibility';
import { EntityDeleteMenu } from '@/features/entity-delete/entity-delete-menu';
import { useFlags } from '@/features/feature-flags';
import { useCopyToClipboard } from '@/hooks/useCopyClipboard';
import { downloadArchive, downloadFailedNotification } from '@/services/entity-download';
import { Action, ActionKind } from '@/ui/molecules/side-menu-action';
import { downloadPanelCircuitAtom } from '@/ui/segments/explore/circuit/elements/download-panel';
import { listLaunchActionsFromDataViewEntity } from '@/ui/segments/workflows/config';
import { cn } from '@/utils/css-class';

import type { ReactNode } from 'react';
import type { ICircuit } from '@/api/entitycore/types/entities/circuit';
import type { EntityTypeValue } from '@/entity-configuration/domain';
import type { WorkspaceContext } from '@/types/common';
import type { TActivityValue } from '@/ui/segments/workflows/config/types';

/** One icon per workflow activity, so every launch button of the same category reads alike. */
const ACTIVITY_LAUNCH_ICON: Record<TActivityValue, ReactNode> = {
  [WorkflowActivityDictValue.build]: <ToolOutlined />,
  [WorkflowActivityDictValue.simulate]: <ExperimentOutlined />,
  [WorkflowActivityDictValue.extract]: <ExportOutlined />,
  [WorkflowActivityDictValue.optimize]: <ThunderboltOutlined />,
  [WorkflowActivityDictValue.validate]: <CheckCircleOutlined />,
  [WorkflowActivityDictValue.process]: <SyncOutlined />,
};

export default function ActionMenu({
  entity,
  ctx,
  type,
  parentLink,
  isPublicEntity,
  variant = ViewVariant.Light,
}: {
  entity: EntityTypeValue;
  ctx: WorkspaceContext;
  type: TExtendedEntitiesTypeDict;
  parentLink: string;
  isPublicEntity: boolean;
  variant?: TViewVariant;
}) {
  const { push } = useRouter();
  const [, setCircuit] = useAtom(downloadPanelCircuitAtom);
  const { error: notifyError, success: notifySuccess } = useAppNotification();
  const flags = useFlags();
  const entityType = getEntityByExtendedType({ type });
  if (!entityType) notFound();

  const [, copy, , copying] = useCopyToClipboard({
    onSuccess: () => {
      notifySuccess({
        message: 'ID Copied',
        description: 'The entity ID has been copied to your clipboard.',
        duration: 3,
        placement: 'topRight',
      });
    },
    onError: () => {
      notifyError({
        message: 'Copy Failed',
        description: 'Could not copy to clipboard. Please copy the ID manually.',
        placement: 'topRight',
      });
    },
  });

  const downloadArchiveMutation = useMutation({
    mutationFn: async () => {
      if (entity.type === ExtendedEntitiesTypeDict.Circuit) setCircuit(entity as ICircuit);
      else {
        await downloadArchive(entityType.type, [entity.id], ctx);
      }
    },
    onError: (error: Error) => notifyError(downloadFailedNotification(error)),
  });
  const launchActions = useMemo(
    () =>
      listLaunchActionsFromDataViewEntity({
        workspace: ctx,
        extendedType: type,
        entityId: entity.id,
        entity,
        flags,
      }),
    [ctx, type, entity, flags]
  );

  const launchBlockReason = getWorkflowLifecycleBlockReason(entity);

  const textColor = variant === ViewVariant.Default ? 'text-white' : 'text-primary-9';

  return (
    <>
      {launchActions.length > 0 && (
        <div className={cn('mt-5 px-5 text-base font-bold', textColor)}>
          <div
            className={cn(
              // -mx-5 cancels the panel's own px-5, so the box reaches the same edges as the tabs above
              '-mx-5 flex flex-col gap-2 rounded-xl border px-4 pt-3 pb-5',
              variant === ViewVariant.Default ? 'border-white/20' : 'border-gray-200'
            )}
          >
            <div className="px-1 text-base font-bold xl:text-lg">Start workflow</div>
            {launchActions.map(({ activity, workflow, label, buildHref }) => {
              const isSimulate = activity === WorkflowActivityDictValue.simulate;
              // the e2e suite addresses Simulate by this id, so it stays unsuffixed
              const testId = isSimulate
                ? 'data-view-action-simulate'
                : `data-view-action-${activity}-${workflow.targetType}`;

              return (
                <Action
                  key={testId}
                  variant={variant}
                  kind={ActionKind.Button}
                  testId={testId}
                  // built on click: the URL writes the entity pre-selection to sessionStorage
                  onClick={() => push(buildHref())}
                  disabled={Boolean(launchBlockReason)}
                  disabledReason={launchBlockReason}
                  icon={ACTIVITY_LAUNCH_ICON[activity]}
                  prominent
                >
                  {label}
                </Action>
              );
            })}
          </div>
        </div>
      )}

      <div
        data-testid="data-view-actions"
        className={cn('mt-6 flex flex-col gap-2 px-5 text-base font-bold', textColor)}
      >
        <Action
          variant={variant}
          kind={ActionKind.Button}
          testId="data-view-action-copy-id"
          onClick={() => !copying && copy(entity.id)}
          icon={
            !copying ? (
              <CopyOutlined />
            ) : (
              <CheckOutlined
                className={cn({
                  'text-teal-600': variant === ViewVariant.Light,
                  'text-white!': variant === ViewVariant.Default,
                })}
              />
            )
          }
        >
          {copying ? 'Copied' : 'Copy ID'}
        </Action>

        {entityType.isDownloadable && (
          <Action
            variant={variant}
            kind={ActionKind.Button}
            testId="data-view-action-download"
            onClick={downloadArchiveMutation.mutateAsync}
            icon={downloadArchiveMutation.isPending ? <LoadingOutlined /> : <DownloadOutlined />}
          >
            Download
          </Action>
        )}

        {entityType.isDeletable && (
          <EntityDeleteMenu
            extendedType={type}
            entityId={entity.id}
            typeLabel={entityType.title}
            ctx={ctx}
            parentLink={parentLink}
            isPublic={isPublicEntity}
            variant={variant}
          />
        )}
      </div>
    </>
  );
}
