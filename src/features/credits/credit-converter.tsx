'use client';

import { Button } from 'antd';
import { atom, useAtom } from 'jotai';
import { useState } from 'react';

import { CreditConversionDocument } from '@/api/workspace-manager/gql/graphql';
import { useWorkspaceLazyQuery } from '@/api/workspace-manager/hooks';
import { formatMinorCurrency } from '@/features/stripe/utils';
import { classNames } from '@/util/utils';

import { CreditsAmountInput } from './credits-amount-input';

import type { TCreditConversionQuery } from '@/api/workspace-manager/gql/graphql';

export const creditAtom = atom<{ credits: number; step: 'overview' | 'pay' | null }>({
  credits: 0,
  step: 'overview',
});

export function CreditConverter({
  showActions = true,
  onClose,
}: {
  showActions?: boolean;
  onClose: () => void;
}) {
  const [{ credits }, updateCreditState] = useAtom(creditAtom);
  const [conversion, setConversion] = useState<TCreditConversionQuery['creditConversion'] | null>(
    null
  );
  const [convert, conversionQuery] = useWorkspaceLazyQuery(CreditConversionDocument);
  const handleCreditsChange = (value: number | undefined) => {
    setConversion(null);
    updateCreditState((prev) => ({ ...prev, credits: value ?? 0 }));
  };

  const onClick = async () => {
    if (credits > 0) {
      const nextConversion = await convert({ variables: { credits, currency: 'chf' } });
      if (nextConversion.data) {
        setConversion(nextConversion.data.creditConversion);
        updateCreditState((prev) => ({ ...prev, step: 'pay' }));
      }
    }
  };

  return (
    <div data-testid="credit-converter" className="mx-auto flex w-full flex-col items-center">
      <div className="w-full rounded-lg border border-neutral-200 bg-white p-6 shadow-xs">
        <CreditsAmountInput
          value={credits || undefined}
          onValueChange={handleCreditsChange}
          hint={
            conversion
              ? formatMinorCurrency(conversion.subtotalMinor, conversion.currency)
              : 'CHF 0.00'
          }
          savingsHint={conversion?.discountPct ? `You saved ${conversion.discountPct}%` : undefined}
          className="mb-4 border-neutral-200 bg-white text-primary-8 shadow-xs"
          inputClassName="border-neutral-200 bg-white text-center text-primary-8 placeholder:text-primary-8/40"
          loadingHint={conversionQuery.loading}
        />
        {showActions && (
          <div className="flex items-center justify-center gap-2">
            <Button
              key="cancel-btn"
              className={classNames(
                'text-primary-8 rounded-md bg-white px-6',
                'hover:border-primary-8 hover:text-primary-8! hover:border! hover:bg-white! hover:font-bold'
              )}
              type="text"
              size="large"
              htmlType="button"
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              key="payment-btn"
              className={classNames(
                'text-primary-8 rounded-md border-neutral-300 bg-white px-6',
                'hover:border-primary-8 hover:text-primary-8! hover:border! hover:bg-white! hover:font-bold'
              )}
              type="text"
              size="large"
              htmlType="button"
              disabled={credits <= 0 || conversionQuery.loading}
              onClick={onClick}
            >
              Payment
            </Button>
          </div>
        )}
      </div>
      {!showActions && (
        <div className="my-8 flex gap-2">
          <span className="size-2 rounded-full bg-neutral-400" />
          <span className="size-2 rounded-full bg-neutral-300" />
          <span className="size-2 rounded-full bg-neutral-300" />
        </div>
      )}
    </div>
  );
}
