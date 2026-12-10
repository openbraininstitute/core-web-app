'use client';

import * as SwitchPrimitives from '@radix-ui/react-switch';
import { atom } from 'jotai';

import { getTiers } from '@/api/workspace-manager/queries/billing';
import { BillingInterval } from '@/api/workspace-manager/types/schema';
import { getSanityTiers } from '@/services/sanity';
import { classNames } from '@/util/utils';

import type { ComponentPropsWithRef } from 'react';
import type { TBillingInterval, TTierCode, TTierPrice } from '@/api/workspace-manager/types/schema';
import type { ContentForPricing } from '@/components/LandingPage/content/pricing';

type PriceValue = {
  value: number;
  currency: string;
};

type TierPrice = {
  month: Array<PriceValue>;
  discount: Array<PriceValue>;
  yearNormal: Array<PriceValue>;
  yearDiscount: Array<PriceValue>;
};

export type TTierFeature = {
  title: string;
  specialLabel?: Array<string>;
  tooltip?: Array<string>;
};

type FeatureCategory = {
  title: string;
  available: boolean;
  featuresList: Array<TTierFeature>;
};
export type TSingleTier = {
  id: string;
  title: string;
  notes?: Array<string>;
  price?: TierPrice;
  features: Array<FeatureCategory>;
};
export type Interval = TBillingInterval;

export type TExtendedTier = TSingleTier & {
  code?: TTierCode;
  prices: TTierPrice[];
};

type TiersData = {
  tiers: TSingleTier[];
};

export const FlowStepDict = {
  Select: 'select',
  EmailVerification: 'email-verification',
  Pay: 'pay',
} as const;
type TFlowStep = (typeof FlowStepDict)[keyof typeof FlowStepDict];

export const IntervalDict = BillingInterval;
type TInterval = TBillingInterval;
export const DefaultCurrency = 'chf';

export const flowAtom = atom<{
  step: TFlowStep | null;
  tier: TExtendedTier | null;
  interval: TInterval;
  currency?: string;
}>({
  step: FlowStepDict.Select,
  tier: null,
  interval: IntervalDict.Month,
  currency: DefaultCurrency,
});

export function Switch({
  className,
  thumbCls,
  ref,
  ...props
}: ComponentPropsWithRef<typeof SwitchPrimitives.Root> & {
  thumbCls: string;
}) {
  return (
    <SwitchPrimitives.Root
      className={classNames(
        'peer inline-flex h-5 w-11 shrink-0 cursor-pointer items-center',
        'data-[state=unchecked]:bg-input border-primary-8 rounded-full border-2 transition-colors',
        'focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-hidden',
        'focus-visible:ring-offset-background data-[state=checked]:bg-primary disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      {...props}
      ref={ref}
    >
      <SwitchPrimitives.Thumb
        className={classNames(
          'bg-background pointer-events-none block h-3 w-3 rounded-full shadow-lg ring-0 transition-transform',
          'data-[state=checked]:translate-x-5 data-[state=unchecked]:translate-x-0',
          thumbCls
        )}
      />
    </SwitchPrimitives.Root>
  );
}

function transformData(data: ContentForPricing): TiersData {
  const transformedTiers: TSingleTier[] = data.plans.map((plan) => {
    const tierFeatures: FeatureCategory[] = data.features.map((category) => {
      // transform features within this category for this plan
      const featuresList = category.features?.flatMap((feature) => {
        // Check if this feature is available for the current plan
        const planFeature = feature.plans?.find((p) => p.id === plan.id);

        if (!planFeature) {
          return [];
        }
        const transformedFeature: TTierFeature = {
          title: feature.title,
        };
        if (planFeature.label) {
          transformedFeature.specialLabel = [planFeature.label];
        }
        if (planFeature.tooltip) {
          transformedFeature.tooltip = [planFeature.tooltip];
        }

        return [transformedFeature];
      });

      return {
        title: category.title,
        available: category.available,
        featuresList,
      };
    });

    const transformedTier: TSingleTier = {
      id: plan.id,
      title: plan.title,
      features: tierFeatures,
    };

    if (plan.notes && plan.notes.length > 0) {
      transformedTier.notes = plan.notes;
    }

    if (plan.price) {
      transformedTier.price = {
        month: plan.price.month || [],
        discount: plan.price.discount ?? [],
        yearNormal: plan.price.yearNormal || [],
        yearDiscount: plan.price.yearDiscount || [],
      };
    }

    return transformedTier;
  });

  return {
    tiers: transformedTiers,
  };
}

export async function getAllTiers(): Promise<Array<TExtendedTier>> {
  const [appTiers, sanityTiers] = await Promise.all([getTiers(), getSanityTiers()]);
  if (!sanityTiers) {
    throw new Error('Tiers can not be fetched');
  }
  const bySanityId = new Map(appTiers.map((tier) => [tier.sanityId, tier]));
  return transformData(sanityTiers).tiers.map((tier) => {
    const app = bySanityId.get(tier.id);
    return { ...tier, code: app?.code, prices: app?.prices ?? [] };
  });
}
