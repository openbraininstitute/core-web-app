'use client';

import {
  DeleteOutlined,
  EllipsisOutlined,
  LoadingOutlined,
  ReloadOutlined,
  UpOutlined,
} from '@ant-design/icons';
import { useId, useState } from 'react';
import { match, P } from 'ts-pattern';

import { Action, ActionKind } from '@/ui/molecules/side-menu-action';

import { EntityDeleteDialog } from './entity-delete-dialog';
import {
  blockerReason,
  checkFailedReason,
  GONE_TEXT,
  NOT_DELETABLE_TEXT,
  nounOf,
  publicReason,
  refusalOf,
  signedOutReason,
} from './helpers';
import {
  DeleteFailure,
  type TDeletePlanInput,
  type TDeletePlanResult,
  type TDeleteState,
} from './types';
import { useDeleteEntity } from './use-delete-entity';
import { useDeletePlan } from './use-delete-plan';

import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { TViewVariant } from '@/constants';
import type { WorkspaceContext } from '@/types/common';

const CHECKING_TEXT = 'Checking linked items…';

function deleteStateOf({
  isPublic,
  isError,
  result,
  entityId,
  noun,
}: {
  isPublic: boolean;
  isError: boolean;
  result: TDeletePlanResult | undefined;
  entityId: string;
  noun: string;
}): TDeleteState {
  return match({ isPublic, isError, result })
    .with({ isPublic: true }, () => ({ checking: false, reason: publicReason(noun) }))
    .with({ isError: true }, () => ({ checking: false, reason: checkFailedReason(noun) }))
    .with({ result: P.nullish }, () => ({ checking: true, reason: CHECKING_TEXT }))
    .with({ result: { ok: false, reason: DeleteFailure.NotFound } }, () => ({
      checking: false,
      reason: GONE_TEXT,
    }))
    .with({ result: { ok: false, reason: DeleteFailure.SignedOut } }, () => ({
      checking: false,
      reason: signedOutReason(noun),
    }))
    .with({ result: { ok: false } }, () => ({ checking: false, reason: NOT_DELETABLE_TEXT }))
    .with({ result: { ok: true, plan: { blocker: P.nonNullable.select() } } }, (blocker) => ({
      checking: false,
      reason: blockerReason(blocker, entityId),
    }))
    .otherwise(() => ({ checking: false }));
}

/** "More actions" on a detail page: expands to the Delete action, which opens the review. */
export function EntityDeleteMenu({
  extendedType,
  entityId,
  typeLabel,
  ctx,
  parentLink,
  isPublic,
  variant,
}: {
  extendedType: TExtendedEntitiesTypeDict;
  entityId: string;
  /** the detail page's label for the type, e.g. "ME-model" */
  typeLabel: string;
  ctx: WorkspaceContext;
  parentLink: string;
  isPublic: boolean;
  variant: TViewVariant;
}) {
  const groupId = useId();
  const [expanded, setExpanded] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const input: TDeletePlanInput = {
    extendedType,
    id: entityId,
    virtualLabId: ctx.virtualLabId,
    projectId: ctx.projectId,
  };
  const query = useDeletePlan(input, !isPublic && (expanded || dialogOpen));
  const plan = query.data?.ok ? query.data.plan : null;
  const remove = useDeleteEntity({ input, plan, parentLink });
  const noun = nounOf(typeLabel);
  const checkFailed = !isPublic && query.isError && !query.isFetching;
  const state = deleteStateOf({
    isPublic,
    isError: checkFailed,
    result: query.data,
    entityId,
    noun,
  });

  return (
    <>
      <Action
        variant={variant}
        kind={ActionKind.Button}
        testId="data-view-action-more"
        icon={expanded ? <UpOutlined /> : <EllipsisOutlined />}
        aria-expanded={expanded}
        aria-controls={expanded ? groupId : undefined}
        onClick={() => setExpanded((open) => !open)}
      >
        More actions
      </Action>

      {expanded && (
        <div id={groupId} className="flex flex-col gap-2">
          <Action
            variant={variant}
            kind={ActionKind.Button}
            testId="data-view-action-delete"
            destructive
            icon={state.checking ? <LoadingOutlined /> : <DeleteOutlined />}
            disabled={Boolean(state.reason)}
            disabledReason={state.reason}
            onClick={() => {
              remove.reset();
              setDialogOpen(true);
            }}
          >
            Delete
          </Action>
          {checkFailed && (
            <Action
              variant={variant}
              kind={ActionKind.Button}
              testId="data-view-action-delete-retry"
              icon={<ReloadOutlined />}
              onClick={() => query.refetch()}
            >
              Try again
            </Action>
          )}
        </div>
      )}

      {dialogOpen && plan && (
        <EntityDeleteDialog
          plan={plan}
          noun={noun}
          refusal={refusalOf(remove.error)}
          pending={remove.isPending}
          error={remove.error?.message ?? null}
          onConfirm={() => remove.mutate()}
          onClose={() => setDialogOpen(false)}
        />
      )}
    </>
  );
}
