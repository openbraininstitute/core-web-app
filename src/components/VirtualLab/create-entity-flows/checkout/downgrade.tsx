'use client';

import { LoadingOutlined } from '@ant-design/icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';

import { problemCode } from '@/api/workspace-manager/errors';
import { cancelSubscription } from '@/api/workspace-manager/queries/billing';
import { ErrorCode } from '@/api/workspace-manager/types/schema';
import { useAppNotification } from '@/components/notification';
import { useActiveSubscription } from '@/hooks/use-active-subscription';
import { messages } from '@/i18n/en/payment';
import { Button } from '@/ui/molecules/button';
import { workspaceManagerKeys } from '@/ui/use-query-keys/workspace-manager';
import { cn } from '@/utils/css-class';

import type { TErrorCode } from '@/api/workspace-manager/types/schema';

type Props = {
  onBack: () => void;
};

const DOWNGRADE_ERRORS: Partial<Record<TErrorCode, string>> = {
  [ErrorCode.SubscriptionNotFound]: messages.subscriptionDowngradeErrorEntityNotFoundDescription,
  [ErrorCode.SubscriptionAlreadyCanceled]:
    messages.subscriptionDowngradeErrorInvalidRequestDescription,
};

export function DowngradeFree({ onBack }: Props) {
  const { error: errorNotify, success: successNotify } = useAppNotification();
  const queryClient = useQueryClient();
  const { data: activeSubscription } = useActiveSubscription();
  const { mutate, isPending } = useMutation({
    mutationFn: ({ subscriptionId, reason }: { subscriptionId: string; reason: string }) =>
      cancelSubscription({ subscriptionId, body: { reason } }),
    onError: (err) => {
      const code = problemCode(err);
      errorNotify({
        message: messages.subscriptionDowngradeErrorTitle,
        description:
          (code && DOWNGRADE_ERRORS[code]) ?? messages.subscriptionDowngradeErrorDescription,
        placement: 'topRight',
        key: 'subscription-downgrade-error',
      });
    },
    onSuccess: (res) => {
      if (res.subscription?.currentPeriodEnd) {
        const description = messages.subscriptionDowngradeSuccessDescription.replace(
          '$$date',
          format(new Date(res.subscription.currentPeriodEnd), 'MMM dd, yyyy')
        );
        successNotify({
          message: messages.subscriptionDowngradeSuccessTitle,
          description,
          placement: 'topRight',
          key: 'subscription-downgrade-success',
        });
      }
      onBack();
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: workspaceManagerKeys.mySubscription() });
    },
  });

  const onDowngradeSubmit = (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const form = e.currentTarget;
    if (!activeSubscription) {
      errorNotify({
        message: messages.subscriptionDowngradeErrorTitle,
        description: messages.subscriptionDowngradeErrorEntityNotFoundDescription,
        placement: 'topRight',
        key: 'subscription-downgrade-error',
      });
      return;
    }
    const reason = String(new FormData(form).get('reason') ?? '');
    mutate({ subscriptionId: activeSubscription.uuid, reason }, { onSettled: () => form.reset() });
  };

  return (
    <div className="flex flex-col gap-2 border border-gray-100 p-7 rounded-2xl">
      <h1 className="text-3xl font-semibold text-primary-9">Downgrading</h1>
      <div className="text-primary-9 text-lg font-light">
        <p className="mb-0">
          If you downgrade to the Free plan, you’ll lose access to Pro pricing.
        </p>
        <p className="text-base font-light">
          Workflow runs such as builds, simulations, notebooks, and AI assistant usage will be
          charged at the standard Free plan rates.
        </p>
      </div>
      <form name="downgrade-form" className="mt-3" onSubmit={onDowngradeSubmit}>
        <label htmlFor="reason" className="mb-1 text-lg font-bold text-primary-9">
          Reason <span className="text-sm font-light text-neutral-400">(Optional):</span>
        </label>
        <textarea
          id="reason"
          name="reason"
          rows={5}
          className={cn(
            'border! w-full rounded-lg border-neutral-2 p-3 text-lg font-medium! text-black!',
            'outline-none focus:border-primary-4 focus:ring-gray-200 focus:ring-2'
          )}
        />
        <div className="flex items-center justify-end gap-3 pt-4">
          <Button
            rounded
            type="button"
            variant="outline"
            size="lg"
            className="hover:bg-primary-9! hover:text-white w-max  text-primary-9"
            onClick={onBack}
          >
            Keep Pro Plan
          </Button>
          <Button
            rounded
            type="submit"
            variant="shadow"
            size="lg"
            disabled={isPending}
            className={cn('w-max')}
          >
            <div className="flex items-center gap-2">
              Confirm downgrade
              {isPending && <LoadingOutlined spin />}
            </div>
          </Button>
        </div>
      </form>
    </div>
  );
}
