'use client';

import { LoadingOutlined } from '@ant-design/icons';
import { useMutation } from '@apollo/client/react';
import { format } from 'date-fns';

import { errorMessage, PayloadError, unwrapPayload } from '@/api/workspace-manager/errors';
import { CancelSubscriptionDocument } from '@/api/workspace-manager/gql/graphql';
import { useAppNotification } from '@/components/notification';
import { evictSubscription } from '@/features/payments/cache';
import { useActiveSubscription } from '@/hooks/use-active-subscription';
import { messages } from '@/i18n/en/payment';
import { Button } from '@/ui/molecules/button';
import { cn } from '@/utils/css-class';

type Props = {
  onBack: () => void;
};

function downgradeErrorDescription(error: unknown): string {
  if (error instanceof PayloadError) {
    if (error.has('SUBSCRIPTION_NOT_FOUND')) {
      return messages.subscriptionDowngradeErrorEntityNotFoundDescription;
    }
    if (error.has('SUBSCRIPTION_ALREADY_CANCELED')) {
      return messages.subscriptionDowngradeErrorInvalidRequestDescription;
    }
  }
  return errorMessage(error);
}

export function DowngradeFree({ onBack }: Props) {
  const { error: errorNotify, success: successNotify } = useAppNotification();
  const { data: activeSubscription } = useActiveSubscription();
  const [cancelSubscription, { loading: isPending }] = useMutation(CancelSubscriptionDocument, {
    // the returned plan updates itself; while Stripe has not answered (`processing`) the
    // caller's plan is read again
    update(cache, { data }) {
      if (data?.cancelSubscription.processing) {
        evictSubscription(cache, { viewer: ['activeSubscription'] });
      }
    },
  });

  const onDowngradeSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const form = e.currentTarget;
    const reason = String(new FormData(form).get('reason') ?? '');
    const notifyError = (description: string) =>
      errorNotify({
        message: messages.subscriptionDowngradeErrorTitle,
        description,
        placement: 'topRight',
        key: 'subscription-downgrade-error',
      });
    if (!activeSubscription) {
      notifyError(messages.subscriptionDowngradeErrorEntityNotFoundDescription);
      return;
    }
    try {
      const { data } = await cancelSubscription({
        variables: { input: { subscriptionUuid: activeSubscription.uuid, reason } },
      });
      const { subscription } = unwrapPayload(data?.cancelSubscription);
      if (subscription?.currentPeriodEnd) {
        successNotify({
          message: messages.subscriptionDowngradeSuccessTitle,
          description: messages.subscriptionDowngradeSuccessDescription.replace(
            '$$date',
            format(new Date(subscription.currentPeriodEnd), 'MMM dd, yyyy')
          ),
          placement: 'topRight',
          key: 'subscription-downgrade-success',
        });
      }
      onBack();
    } catch (error) {
      notifyError(downgradeErrorDescription(error));
    }
    // After both paths (the catch does not rethrow); no `finally`: React Compiler cannot lower it.
    form.reset();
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
