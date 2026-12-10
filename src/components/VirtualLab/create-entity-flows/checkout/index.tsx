'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAtom } from 'jotai';
import { useEffect } from 'react';

import { getMe } from '@/api/workspace-manager/queries/viewer';
import { TiersList } from '@/components/VirtualLab/create-entity-flows/checkout/tiers-list';
import { EmailVerification } from '@/features/email-verification';
import { flowAtom, SubscriptionPaymentForm } from '@/features/payments/subscription';
import {
  DefaultCurrency,
  FlowStepDict,
  IntervalDict,
} from '@/features/payments/subscription/shared';
import { workspaceManagerKeys } from '@/ui/use-query-keys/workspace-manager';

import type { TSubscription } from '@/api/workspace-manager/types/schema';

type Props = {
  data: TSubscription | null;
  onExpandedChange: ((expanded: boolean) => void) | undefined;
};

export function CheckoutFlow({ data, onExpandedChange }: Props) {
  const [flow, updateFlow] = useAtom(flowAtom);
  const queryClient = useQueryClient();

  const onPreviousStep = () => {
    updateFlow((prev) => ({ ...prev, step: FlowStepDict.Select, tier: null }));
  };

  const { data: virtualLab } = useQuery({
    queryKey: workspaceManagerKeys.ownedVirtualLab(),
    queryFn: getMe,
  });

  const onVerificationComplete = async () => {
    await queryClient.invalidateQueries({ queryKey: workspaceManagerKeys.ownedVirtualLab() });
    updateFlow((prev) => ({ ...prev, step: FlowStepDict.Pay }));
  };

  useEffect(() => {
    return () => {
      updateFlow(() => ({
        interval: IntervalDict.Month,
        step: FlowStepDict.Select,
        tier: null,
        currency: DefaultCurrency,
      }));
    };
  }, [updateFlow]);

  return (
    <div className="relative flex h-full grow flex-col mt-3">
      <div className={flow.step !== FlowStepDict.Select ? 'hidden' : 'h-full'}>
        <TiersList
          subscriptionData={data}
          currentTier={data?.tierCode}
          onExpandedChange={onExpandedChange}
        />
      </div>

      <div
        className={
          flow.step !== FlowStepDict.EmailVerification ? 'hidden' : 'h-full p-10 max-w-3xl mx-auto'
        }
      >
        {virtualLab && !virtualLab.referenceEmailVerifiedAt && (
          <EmailVerification
            virtualLabId={virtualLab.uuid}
            onVerificationComplete={onVerificationComplete}
          />
        )}
      </div>
      <div className={flow.step !== FlowStepDict.Pay ? 'hidden' : 'h-full'}>
        <SubscriptionPaymentForm onPrevious={onPreviousStep} />
      </div>
    </div>
  );
}

export default CheckoutFlow;
