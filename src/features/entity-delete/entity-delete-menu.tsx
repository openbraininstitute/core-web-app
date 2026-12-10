'use client';

import { DeleteOutlined, EllipsisOutlined, LoadingOutlined, UpOutlined } from '@ant-design/icons';
import { useId, useState } from 'react';
import { match, P } from 'ts-pattern';

import { Action, ActionKind } from '@/ui/molecules/side-menu-action';

import { EntityDeleteDialog } from './entity-delete-dialog';
import { blockerReason, nounOf } from './helpers';
import { DeleteFailure, type TDeletePlanInput, type TDeletePlanResult } from './types';
import { useDeleteEntity } from './use-delete-entity';
import { useDeletePlan, usePrefetchDeletePlan } from './use-delete-plan';

import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { TViewVariant } from '@/constants';
import type { WorkspaceContext } from '@/types/common';

const CHECKING_TEXT = 'Checking linked items…';
const CHECK_FAILED_TEXT =
  'The linked items could not be checked. Close More actions and open it again to retry.';
const PUBLIC_TEXT = 'Public entities cannot be deleted.';
const GONE_TEXT = 'This entity no longer exists.';
const NOT_DELETABLE_TEXT = 'This entity cannot be deleted.';

/** `reason` is set when the delete cannot start; it shows in the disabled button's tooltip. */
type TDeleteState = { readonly checking: boolean; readonly reason?: string };

function deleteStateOf({
  isPublic,
  isError,
  result,
  entityId,
}: {
  isPublic: boolean;
  isError: boolean;
  result: TDeletePlanResult | undefined;
  entityId: string;
}): TDeleteState {
  return match({ isPublic, isError, result })
    .with({ isPublic: true }, () => ({ checking: false, reason: PUBLIC_TEXT }))
    .with({ isError: true }, () => ({ checking: false, reason: CHECK_FAILED_TEXT }))
    .with({ result: P.nullish }, () => ({ checking: true, reason: CHECKING_TEXT }))
    .with({ result: { ok: false, reason: DeleteFailure.NotFound } }, () => ({
      checking: false,
      reason: GONE_TEXT,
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
  const [refusal, setRefusal] = useState<string | null>(null);
  const input: TDeletePlanInput = {
    extendedType,
    id: entityId,
    virtualLabId: ctx.virtualLabId,
    projectId: ctx.projectId,
  };
  const query = useDeletePlan(input, !isPublic && (expanded || dialogOpen));
  const prefetch = usePrefetchDeletePlan(input);
  const plan = query.data?.ok ? query.data.plan : null;
  const remove = useDeleteEntity({
    input,
    plan,
    parentLink,
    onRefused: setRefusal,
  });
  const state = deleteStateOf({ isPublic, isError: query.isError, result: query.data, entityId });
  const noun = nounOf(plan?.typeLabel ?? typeLabel);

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
        onPointerEnter={isPublic ? undefined : prefetch}
        onFocus={isPublic ? undefined : prefetch}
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
              setRefusal(null);
              remove.reset();
              setDialogOpen(true);
            }}
          >
            Delete
          </Action>
        </div>
      )}

      {dialogOpen && plan && (
        <EntityDeleteDialog
          plan={plan}
          noun={noun}
          refusal={refusal}
          pending={remove.isPending}
          error={remove.error?.message ?? null}
          onConfirm={() => remove.mutate()}
          onClose={() => setDialogOpen(false)}
        />
      )}
    </>
  );
}
