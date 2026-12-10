'use client';

import { DeleteOutlined, EllipsisOutlined, LoadingOutlined } from '@ant-design/icons';
import { useState } from 'react';
import { match, P } from 'ts-pattern';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/ui/molecules/dropdown-menu';
import { Action, ActionKind } from '@/ui/molecules/side-menu-action';
import { ConfirmDeleteDialog, type IDeleteRefusal } from '@/ui/segments/confirm-delete-dialog';
import { cn } from '@/utils/css-class';

import { blockerReason, goesWithOf, nounOf } from './helpers';
import {
  DeleteFailure,
  type TDeletePlan,
  type TDeletePlanInput,
  type TDeletePlanResult,
} from './types';
import { useDeleteEntity } from './use-delete-entity';
import { useDeletePlan, usePrefetchDeletePlan } from './use-delete-plan';

import type { TExtendedEntitiesTypeDict } from '@/api/entitycore/types/extended-entity-type';
import type { TViewVariant } from '@/constants';
import type { WorkspaceContext } from '@/types/common';

const READY_TEXT = 'Opens a confirmation dialog. Nothing is deleted until you confirm.';
const CHECKING_TEXT = 'Checking linked items…';
const CHECK_FAILED_TEXT = 'The linked items could not be checked. Close the menu and try again.';
const PUBLIC_TEXT = 'Public entities cannot be deleted.';
const GONE_TEXT = 'This entity no longer exists.';
const NOT_DELETABLE_TEXT = 'This entity cannot be deleted.';
const REFUSAL_TITLE = 'Deletion cancelled';
const REFUSAL_LEAD = 'The linked items changed after this dialog was opened. Nothing was deleted.';
const PERMANENT = 'This action cannot be undone.';

type TItemState = { readonly ready: boolean; readonly checking: boolean; readonly text: string };

const blocked = (text: string): TItemState => ({ ready: false, checking: false, text });

function itemStateOf({
  isPublic,
  isError,
  result,
  entityId,
}: {
  isPublic: boolean;
  isError: boolean;
  result: TDeletePlanResult | undefined;
  entityId: string;
}): TItemState {
  return match({ isPublic, isError, result })
    .with({ isPublic: true }, () => blocked(PUBLIC_TEXT))
    .with({ isError: true }, () => blocked(CHECK_FAILED_TEXT))
    .with({ result: P.nullish }, () => ({ ready: false, checking: true, text: CHECKING_TEXT }))
    .with({ result: { ok: false, reason: DeleteFailure.NotFound } }, () => blocked(GONE_TEXT))
    .with({ result: { ok: false } }, () => blocked(NOT_DELETABLE_TEXT))
    .with({ result: { ok: true, plan: { blocker: P.nonNullable.select() } } }, (blocker) =>
      blocked(blockerReason(blocker, entityId))
    )
    .otherwise(() => ({ ready: true, checking: false, text: READY_TEXT }));
}

function EntityDeleteDialog({
  plan,
  noun,
  refusal,
  onDelete,
  onClose,
}: {
  plan: TDeletePlan;
  noun: string;
  refusal: IDeleteRefusal | null;
  onDelete: () => Promise<unknown>;
  onClose: () => void;
}) {
  const extras = plan.items.length - 1;
  return (
    <ConfirmDeleteDialog
      title={`Delete ${plan.name}?`}
      lead={
        extras > 0
          ? `The ${noun} and the linked items below will be permanently deleted. ${PERMANENT}`
          : `The ${noun} will be permanently deleted. ${PERMANENT}`
      }
      ticket={
        plan.keptWorkflows.length > 0 && (
          <div className="flex flex-col gap-1 rounded-xl bg-fill-2 px-3.5 py-3 text-[13px] text-primary-9">
            {plan.keptWorkflows.map((name) => (
              <p key={name} className="m-0">
                The workflow “{name}” will be kept. Its status will revert to Generated.
              </p>
            ))}
          </div>
        )
      }
      goes={goesWithOf(plan.items)}
      goesLabel="Also deleted"
      cancelText="Cancel"
      requireTypedConfirm={extras > 0}
      button={extras > 0 ? `Delete ${plan.items.length} items` : 'Delete'}
      failedText="The deletion failed."
      retryHint=""
      refusal={refusal}
      onDelete={onDelete}
      onClose={onClose}
    />
  );
}

/** "More actions" on a detail page: its one item opens the review of what a delete takes. */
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
  const [menuOpen, setMenuOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [refusal, setRefusal] = useState<IDeleteRefusal | null>(null);
  const input: TDeletePlanInput = {
    extendedType,
    id: entityId,
    virtualLabId: ctx.virtualLabId,
    projectId: ctx.projectId,
  };
  const query = useDeletePlan(input, !isPublic && (menuOpen || dialogOpen));
  const prefetch = usePrefetchDeletePlan(input);
  const plan = query.data?.ok ? query.data.plan : null;
  const remove = useDeleteEntity({
    input,
    plan,
    parentLink,
    onRefused: (reason) => setRefusal({ title: REFUSAL_TITLE, lead: REFUSAL_LEAD, reason }),
  });
  const item = itemStateOf({ isPublic, isError: query.isError, result: query.data, entityId });
  const noun = nounOf(plan?.typeLabel ?? typeLabel);

  return (
    <>
      <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
        <DropdownMenuTrigger asChild>
          <Action
            variant={variant}
            kind={ActionKind.Button}
            testId="data-view-action-more"
            icon={<EllipsisOutlined />}
            onPointerEnter={isPublic ? undefined : prefetch}
            onFocus={isPublic ? undefined : prefetch}
          >
            More actions
          </Action>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          className="w-(--radix-dropdown-menu-trigger-width) min-w-64 rounded-2xl border-neutral-2 bg-white p-1.5 shadow-lg"
        >
          <DropdownMenuItem
            variant="destructive"
            data-testid="data-view-action-delete"
            aria-disabled={item.ready ? undefined : true}
            description={item.text}
            className={cn(
              'cursor-pointer rounded-xl px-3 py-2.5 text-sm font-bold',
              !item.ready && 'cursor-not-allowed text-neutral-4! focus:bg-neutral-1!'
            )}
            onSelect={(event) => {
              if (!item.ready) {
                event.preventDefault();
                return;
              }
              setRefusal(null);
              setDialogOpen(true);
            }}
          >
            {item.checking ? <LoadingOutlined /> : <DeleteOutlined />}
            Delete {noun}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {dialogOpen && plan && (
        <EntityDeleteDialog
          plan={plan}
          noun={noun}
          refusal={refusal}
          onDelete={() => remove.mutateAsync()}
          onClose={() => setDialogOpen(false)}
        />
      )}
    </>
  );
}
