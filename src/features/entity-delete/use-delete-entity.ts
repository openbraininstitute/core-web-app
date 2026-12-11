import { useMutation, useQueryClient } from '@tanstack/react-query';
import { delay } from 'es-toolkit';
import { useRouter } from 'next/navigation';
import { match, P } from 'ts-pattern';

import { getDeletePlan } from '@/api/entity-delete';
import { useAppNotification } from '@/components/notification';
import { invalidateEntityListings } from '@/features/data-grid/listing-queries';
import { keyBuilderEntityDelete } from '@/ui/use-query-keys/entity-delete';
import { keyBuilderWorkflowStatus } from '@/ui/use-query-keys/workflow-status';

import { deleteEntityWithOutputs } from './actions';
import { DeleteFailedError, extendedTypesOf, isSelectedDeleted } from './helpers';
import {
  DeleteFailure,
  type TDeleteItem,
  type TDeletePlan,
  type TDeletePlanInput,
  type TDeletePlanResult,
} from './types';

const POLL_INTERVAL_MS = 3000;
const MAX_POLLS = 20;
const STABLE_POLLS = 3;
const LOST_ANSWER =
  'The connection was lost before the deletion finished. The list shows what is left; confirm again to finish.';
const UNCONFIRMED = 'The deletion could not be confirmed. Reload the page to see what is left.';

/** Reads the plan until the entity is gone or the set stops changing across `STABLE_POLLS` reads. */
async function settleLostAnswer(
  input: TDeletePlanInput
): Promise<{ gone: true } | { gone: false; plan: TDeletePlan }> {
  let previous: string | null = null;
  let unchanged = 0;
  for (let poll = 0; poll < MAX_POLLS; poll += 1) {
    await delay(POLL_INTERVAL_MS);
    const result = await getDeletePlan(input).catch(() => null);
    if (result && !result.ok && result.reason === DeleteFailure.NotFound) return { gone: true };
    const plan = result?.ok ? result.plan : null;
    const ids = plan ? plan.items.map(({ id }) => id).join(',') : null;
    unchanged = plan && ids === previous ? unchanged + 1 : 1;
    if (plan && unchanged >= STABLE_POLLS) return { gone: false, plan };
    previous = ids;
  }
  throw new Error(UNCONFIRMED);
}

export function useDeleteEntity({
  input,
  plan,
  parentLink,
}: {
  input: TDeletePlanInput;
  plan: TDeletePlan | null;
  parentLink: string;
}) {
  const queryClient = useQueryClient();
  const { replace } = useRouter();
  const { success: notifySuccess, error: notifyError } = useAppNotification();
  const planKey = keyBuilderEntityDelete.plan(input);
  const showPlan = (next: TDeletePlan) =>
    queryClient.setQueryData<TDeletePlanResult>(planKey, { ok: true, plan: next });
  const markGone = async () => {
    await queryClient.cancelQueries({ queryKey: planKey });
    queryClient.setQueryData<TDeletePlanResult>(planKey, {
      ok: false,
      reason: DeleteFailure.NotFound,
    });
  };
  const refreshListings = (items: readonly TDeleteItem[]) =>
    Promise.all([
      invalidateEntityListings(queryClient, [
        ...new Set([input.extendedType, ...extendedTypesOf(items.map(({ type }) => type))]),
      ]),
      queryClient.invalidateQueries({ queryKey: keyBuilderWorkflowStatus.all() }),
      queryClient.invalidateQueries({ queryKey: keyBuilderWorkflowStatus.scanRowsAll() }),
    ]);

  return useMutation({
    mutationFn: async (): Promise<readonly TDeleteItem[]> => {
      if (!plan) throw new Error(UNCONFIRMED);
      const confirmedIds = plan.items.map(({ id }) => id);
      const result = await deleteEntityWithOutputs({ ...input, confirmedIds }).catch(() => null);

      if (!result) {
        const settled = await settleLostAnswer(input);
        if (settled.gone) return plan.items;
        showPlan(settled.plan);
        throw new Error(LOST_ANSWER);
      }

      return match(result)
        .with({ ok: true }, ({ deleted }) => deleted)
        .with({ reason: DeleteFailure.NotFound }, () => plan.items)
        .otherwise((failure) => {
          throw new DeleteFailedError(failure);
        });
    },
    onSuccess: async (deleted) => {
      await markGone();
      await refreshListings(deleted);
      notifySuccess({
        message: 'Deleted successfully',
        description:
          deleted.length > 1
            ? `${deleted.length} items have been deleted.`
            : 'The item has been successfully deleted.',
        placement: 'topRight',
      });
      replace(parentLink);
    },
    onError: async (error) => {
      if (!(error instanceof DeleteFailedError)) return;
      await match(error.result)
        .with(
          { reason: P.union(DeleteFailure.Changed, DeleteFailure.Blocked) },
          async ({ plan: next }) => {
            showPlan(next);
          }
        )
        .with({ reason: DeleteFailure.Partial }, async ({ deleted, remaining }) => {
          await refreshListings(deleted);
          if (!isSelectedDeleted(remaining)) {
            await queryClient.invalidateQueries({ queryKey: planKey });
            return;
          }
          await markGone();
          notifyError({
            message: 'Deleted, with items left over',
            description: error.message,
            placement: 'topRight',
          });
          replace(parentLink);
        })
        .otherwise(async () => undefined);
    },
  });
}
