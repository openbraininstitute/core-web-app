'use client';

import { Segmented } from 'antd';
import { parseAsBoolean, useQueryState } from 'nuqs';

import { adminQueryKeys } from '../../../query-keys';
import { AdminPagedGrid, pagedSource } from '../../../shared/grid';
import { PageHeader } from '../../../shared/page-header';
import { AdminLink } from '../../../shell/admin-link';
import { CapabilityGate } from '../../../shell/capability-gate';
import { shallow } from '../../virtual-lab/ui/list-filters';
import { listPrices } from '../api';
import {
  SERVICE_TYPE_LABELS,
  SERVICE_TYPE_OPTIONS,
  SUBTYPE_OPTIONS,
  tierSummary,
  windowStatus,
} from '../helpers';
import { AccountingFilter, PricesShown } from '../types';
import { WindowStatusPill } from './cells';
import { validityColumns } from './columns';
import { useIdFilter, useOptionFilter } from './filters';
import { NewPriceButton } from './price-actions';

import type { ISimpleColumn } from '@/features/data-grid/presets/simple-grid';
import type { TPrice, TPriceFilters } from '../types';

const PRICES_SOURCE = pagedSource(listPrices);

const SHOWN_OPTIONS = [
  { value: PricesShown.All, label: 'All' },
  { value: PricesShown.Default, label: 'Defaults only' },
];

const priceRowId = (price: TPrice) => `${price.id}:${windowStatus(price)}:${price.updated_at}`;

const COLUMNS: Array<ISimpleColumn<TPrice>> = [
  {
    id: 'price',
    header: 'Price',
    width: { flex: 2, minWidth: 240 },
    renderCell: (price) => (
      <span className="flex min-w-0 flex-col leading-tight">
        <AdminLink
          kind="accountingPrice"
          id={String(price.id)}
          label={price.service_subtype || `#${price.id}`}
          className="max-w-full self-start truncate font-semibold"
        />
        <span className="text-neutral-4 truncate text-sm">
          #{price.id} · {SERVICE_TYPE_LABELS[price.service_type]}
        </span>
      </span>
    ),
  },
  {
    id: 'vlab_id',
    header: 'Applies to',
    width: { width: 130 },
    renderCell: (price) =>
      price.vlab_id ? <AdminLink kind="account" id={price.vlab_id} /> : 'Default',
  },
  {
    id: 'status',
    header: 'Status',
    width: { width: 120 },
    renderCell: (price) => <WindowStatusPill window={price} />,
  },
  ...validityColumns<TPrice>(),
  {
    id: 'tiers',
    header: 'Rate',
    width: { flex: 1, minWidth: 200 },
    getValue: tierSummary,
  },
];

/** A lab's own prices, the ones that win over the defaults. */
export function LabPricesGrid({ vlabId, urlKey }: { vlabId: string; urlKey: string }) {
  return (
    <AdminPagedGrid<TPrice>
      what="prices"
      urlKey={urlKey}
      columns={COLUMNS.filter(({ id }) => id !== 'vlab_id')}
      getRowId={priceRowId}
      dataSource={PRICES_SOURCE}
      queryKey={adminQueryKeys.accountingPrices()}
      params={{ vlab_id: vlabId } satisfies TPriceFilters}
    />
  );
}

export function PricesList() {
  const lab = useIdFilter(AccountingFilter.Vlab, 'Lab');
  const type = useOptionFilter({
    key: 'type',
    placeholder: 'Any type',
    options: SERVICE_TYPE_OPTIONS,
  });
  const subtype = useOptionFilter({
    key: 'subtype',
    placeholder: 'Any subtype',
    options: SUBTYPE_OPTIONS,
    width: 'w-72!',
  });
  const [defaultsOnly, setDefaultsOnly] = useQueryState(
    'defaults',
    parseAsBoolean.withDefault(false).withOptions(shallow)
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <PageHeader
        title="Prices"
        actions={
          <CapabilityGate need="accounting.write">
            <NewPriceButton vlabId={lab.id} />
          </CapabilityGate>
        }
      >
        What each service costs, newest first. A lab's own price wins over the default, and among
        prices in their dates the one that started last applies. Accounting can't delete a price: a
        new one replaces it.
      </PageHeader>
      <div className="flex flex-wrap items-center gap-3">
        {lab.control}
        {type.control}
        {subtype.control}
        {!lab.id && (
          <Segmented
            value={defaultsOnly ? PricesShown.Default : PricesShown.All}
            options={SHOWN_OPTIONS}
            onChange={(value) => setDefaultsOnly(value === PricesShown.Default)}
          />
        )}
      </div>
      <AdminPagedGrid<TPrice>
        fill
        what="prices"
        columns={COLUMNS}
        getRowId={priceRowId}
        dataSource={PRICES_SOURCE}
        queryKey={adminQueryKeys.accountingPrices()}
        params={
          {
            vlab_id: lab.id,
            service_type: type.value,
            service_subtype: subtype.value,
            only_default: !lab.id && defaultsOnly ? true : undefined,
          } satisfies TPriceFilters
        }
      />
    </div>
  );
}
