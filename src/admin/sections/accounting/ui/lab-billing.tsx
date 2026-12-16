'use client';

import { useQuery } from '@tanstack/react-query';
import { match, P } from 'ts-pattern';

import { adminQueryKeys } from '../../../query-keys';
import { CapabilityGate } from '../../../shell/capability-gate';
import { listLabDiscounts } from '../api';
import { currentDiscount, currentDiscountText } from '../helpers';
import { NewDiscountButton } from './discount-actions';
import { LabDiscountsGrid } from './discounts-list';
import { NewPriceButton } from './price-actions';
import { LabPricesGrid } from './prices-list';

/** The discount accounting applies to the lab now. */
export function LabDiscount({ vlabId }: { vlabId: string }) {
  const query = useQuery({
    queryKey: adminQueryKeys.accountingLabDiscounts(vlabId),
    queryFn: ({ signal }) => listLabDiscounts(vlabId, signal),
  });
  return match(query)
    .with({ isError: true }, () => (
      <span className="text-neutral-4">Couldn't load the discount</span>
    ))
    .with({ data: P.select(P.nonNullable) }, (paged) =>
      currentDiscountText(currentDiscount(paged.data))
    )
    .otherwise(() => <span className="text-neutral-4">Loading</span>);
}

/** What accounting charges this lab: its discounts and its own prices. */
export function LabAccountingBilling({ vlabId }: { vlabId: string }) {
  return (
    <>
      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-primary-9 font-semibold">Discounts</h2>
          <CapabilityGate need="accounting.write">
            <NewDiscountButton vlabId={vlabId} />
          </CapabilityGate>
        </div>
        <LabDiscountsGrid vlabId={vlabId} urlKey="discounts" />
      </section>
      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-primary-9 font-semibold">Own prices</h2>
          <CapabilityGate need="accounting.write">
            <NewPriceButton vlabId={vlabId} />
          </CapabilityGate>
        </div>
        <LabPricesGrid vlabId={vlabId} urlKey="prices" />
      </section>
    </>
  );
}
