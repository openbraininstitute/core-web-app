'use client';
import { RiRestartLine } from '@remixicon/react';
import { useQueries } from '@tanstack/react-query';
import { noop } from 'es-toolkit/compat';
import { useAtom } from 'jotai';
import { useMemo, useState } from 'react';
import { match } from 'ts-pattern';

import {
  OwnedVirtualLabEmailDocument,
  SubscriptionStatus,
  SubscriptionTiersDocument,
} from '@/api/workspace-manager/gql/graphql';
import { useWorkspaceQuery } from '@/api/workspace-manager/hooks';
import { ContactUs } from '@/components/VirtualLab/create-entity-flows/checkout/contact-us';
import { DowngradeFree } from '@/components/VirtualLab/create-entity-flows/checkout/downgrade';
import { TiersListSkeleton } from '@/components/VirtualLab/create-entity-flows/checkout/skeleton';
import { flowAtom, mergeTiers, type TExtendedTier } from '@/features/payments/subscription';
import { getPricingContent, getSanityTiers } from '@/services/sanity';
import { Button } from '@/ui/molecules/button';
import { ErrorMinimal } from '@/ui/molecules/feedback-card';
import { PlanCard } from '@/ui/segments/plans/card';
import { GhostRoundedIconButton } from '@/ui/segments/workspaces/space-manager/sections/elements';
import { cn } from '@/utils/css-class';

import type { TTierCode } from '@/api/workspace-manager/gql/graphql';
import type { TActiveSubscription } from '@/hooks/use-active-subscription';
import type { PlanV2 } from '@/types/virtual-lab/pricing';

type TCurrentTier = TTierCode;
type Props = {
  currentTier?: TCurrentTier;
  subscriptionData: TActiveSubscription | null;
  onExpandedChange: ((expanded: boolean) => void) | undefined;
};

const TiersStep = {
  Listing: 'listing',
  ContactUs: 'contact-us',
  Downgrade: 'downgrade',
} as const;

type TTiersStep = (typeof TiersStep)[keyof typeof TiersStep];

function TiersCards({
  currentTier,
  tiers,
  plans,
  onSelectPremiumTier,
  onSelectFree,
  subscriptionData,
}: {
  currentTier?: TCurrentTier;
  tiers: TExtendedTier[];
  plans: PlanV2[];
  onSelectPremiumTier: () => void;
  onSelectFree: () => void;
  subscriptionData: TActiveSubscription | null;
}) {
  const [, updateFlowState] = useAtom(flowAtom);

  const { data: owned, loading: isPending } = useWorkspaceQuery(OwnedVirtualLabEmailDocument);

  const onTierClick = (t: TExtendedTier) => () => {
    if (t.title === 'Pro' && t.code) {
      if (!isPending && !owned?.viewer.ownedVirtualLab?.referenceEmailVerifiedAt) {
        updateFlowState((prev) => ({ ...prev, tier: t, step: 'email-verification' }));
      } else {
        updateFlowState((prev) => ({ ...prev, tier: t, step: 'pay' }));
      }
    }
  };

  const fallbackOrder = ['Free', 'Pro', 'Enterprise', 'Education'];
  const sortedPlans = plans.toSorted((a, b) => {
    if (a.planOrder != null && b.planOrder != null) return a.planOrder - b.planOrder;
    if (a.planOrder != null) return -1;
    if (b.planOrder != null) return 1;
    const aIdx = fallbackOrder.indexOf(a.name);
    const bIdx = fallbackOrder.indexOf(b.name);
    if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx;
    if (aIdx !== -1) return -1;
    if (bIdx !== -1) return 1;
    return 0;
  });

  const findTier = (planName: string) =>
    tiers.find((t) => t.title.toLowerCase() === planName.toLowerCase());

  const getCta = (plan: PlanV2) => {
    const tier = findTier(plan.name);
    const isCurrentTier = currentTier?.toLowerCase() === plan.name.toLowerCase();
    const isCurrentTierPremium = currentTier?.toLowerCase() === 'premium';
    const isFree = plan.name.toLowerCase() === 'free';
    const isPro = plan.name.toLowerCase() === 'pro';
    const isPremium =
      plan.name.toLowerCase() === 'premium' || plan.name.toLowerCase() === 'enterprise';
    const isEducation = plan.name.toLowerCase() === 'education';

    if (isCurrentTier)
      return { label: 'Current plan', disabled: true, isCurrentTier, onClick: noop };
    if (isFree && !currentTier)
      return { label: 'Current plan', disabled: true, isCurrentTier, onClick: noop };

    if (
      subscriptionData?.status === SubscriptionStatus.Canceled ||
      subscriptionData?.cancelAtPeriodEnd
    ) {
      if (isPro || isFree) return null;
    }
    if (isCurrentTierPremium && isPro) return null;

    if (isFree)
      return {
        label: 'Downgrade to Free',
        disabled: false,
        isCurrentTier: false,
        onClick: onSelectFree,
      };
    if (isPro && tier)
      return {
        label: 'Upgrade to Pro',
        disabled: false,
        isCurrentTier: false,
        onClick: onTierClick(tier),
      };
    if (isPremium || isEducation)
      return {
        label: 'Contact Us',
        disabled: false,
        isCurrentTier: false,
        onClick: onSelectPremiumTier,
      };

    return null;
  };

  return (
    <div className="grid items-stretch gap-4 pb-3 grid-cols-1 lg:grid-cols-2 xl:grid-cols-4 mr-1">
      {sortedPlans.map((plan) => {
        const cta = getCta(plan);
        const isCurrentTier =
          currentTier?.toLowerCase() === plan.name.toLowerCase() ||
          (plan.name.toLowerCase() === 'free' && !currentTier);
        const buttonVariant = cta?.isCurrentTier ? 'shadow' : cta?.disabled ? 'ghost' : 'outline';
        return (
          <div
            key={plan.name}
            id={`plan-card-${plan.name}`}
            className="flex h-full min-h-0 flex-col gap-y-4 self-stretch rounded-xl"
          >
            <PlanCard
              plan={plan}
              hideContactButton
              isCurrentTier={isCurrentTier}
              className={cn('min-h-0 flex-1', {
                'bg-primary-7 border-primary-5 shadow-md': isCurrentTier,
              })}
            />
            <div className="mt-auto flex min-h-18 shrink-0 items-end pb-6">
              {cta && (
                <Button
                  rounded
                  type="button"
                  variant={buttonVariant}
                  size="lg"
                  className={cn(
                    'w-full border-primary-9 text-primary-9 font-semibold',
                    { 'pointer-events-none': cta.disabled },
                    { 'bg-transparent hover:bg-primary-8 hover:text-white': !cta.disabled },
                    { 'font-bold text-white': isCurrentTier }
                  )}
                  disabled={cta.disabled}
                  onClick={cta.onClick}
                >
                  {cta.label}
                </Button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function TiersList({ currentTier, subscriptionData, onExpandedChange }: Props) {
  const [currentStep, setCurrentStep] = useState<TTiersStep>(TiersStep.Listing);

  const onSelectPremiumTier = () => {
    onExpandedChange?.(false);
    setCurrentStep(TiersStep.ContactUs);
  };
  const onDowngradeFreeClick = () => {
    onExpandedChange?.(false);
    setCurrentStep(TiersStep.Downgrade);
  };
  const onBackToListing = () => {
    onExpandedChange?.(true);
    setCurrentStep(TiersStep.Listing);
  };

  const appTiers = useWorkspaceQuery(SubscriptionTiersDocument);
  const sanity = useQueries({
    queries: [
      {
        queryKey: ['sanity-tiers'],
        queryFn: async () => {
          const content = await getSanityTiers();
          if (!content) throw new Error('Tiers can not be fetched');
          return content;
        },
      },
      {
        queryKey: ['plans-list'],
        queryFn: getPricingContent,
      },
    ],
    combine(result) {
      const [tiersResult, plansResult] = result;
      return {
        loading: tiersResult.isLoading || plansResult.isLoading,
        error: tiersResult.error || plansResult.error,
        sanityTiers: tiersResult.data,
        plans: plansResult.data,
        refresh: () => {
          tiersResult.refetch();
          plansResult.refetch();
        },
      };
    },
  });
  const { plans, sanityTiers } = sanity;
  const loading = appTiers.loading || sanity.loading;
  const error = appTiers.error || sanity.error;
  const refresh = () => {
    void appTiers.refetch();
    sanity.refresh();
  };
  const tiers = useMemo(
    () => (appTiers.data && sanityTiers ? mergeTiers(appTiers.data.tiers, sanityTiers) : []),
    [appTiers.data, sanityTiers]
  );

  if (loading) {
    return <TiersListSkeleton />;
  }

  if (error) {
    return (
      <ErrorMinimal
        title="Unable to load subscription tiers"
        description="We&lsquo;re having trouble loading the subscription tiers. Please try refreshing the page or contact support if the issue persists."
        primaryAction={
          <GhostRoundedIconButton
            label="Refresh"
            icon={<RiRestartLine />}
            onClick={() => refresh()}
          />
        }
      />
    );
  }

  return (
    <div
      id="tiers-list-container"
      className="mx-auto flex h-full max-w-7xl flex-col overflow-y-auto secondary-scrollbar"
    >
      {match({ currentStep })
        .with({ currentStep: TiersStep.ContactUs }, () => (
          <div className="h-full grow">
            <ContactUs onBack={onBackToListing} />
          </div>
        ))
        .with({ currentStep: TiersStep.Downgrade }, () => (
          <div className="h-full grow">
            <DowngradeFree onBack={onBackToListing} />
          </div>
        ))
        .otherwise(() => (
          <TiersCards
            tiers={tiers ?? []}
            plans={plans ?? []}
            currentTier={currentTier}
            onSelectPremiumTier={onSelectPremiumTier}
            onSelectFree={onDowngradeFreeClick}
            subscriptionData={subscriptionData}
          />
        ))}
    </div>
  );
}
