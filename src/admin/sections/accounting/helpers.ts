import dayjs from 'dayjs';
import { match, P } from 'ts-pattern';

import { ApiError } from '@/api/error';
import { formatBytes, formatDurationFromSeconds, formatNumber } from '@/utils/format';

import { ADMIN_ROOT } from '../../routes';
import { changedFields } from '../../shared/changed-fields';
import { parseDay } from '../../shared/day';
import { afterDate, REQUIRED } from '../../shared/form-modal';
import { FormFieldKind } from '../../shared/form-props';
import { formatDateTime } from '../../shared/format';
import { gridParams } from '../../shared/grid-params';
import { MeterTone } from '../../shared/stacked-meter/types';
import { Amount, Fraction, MAX_QUANTITY } from './schemas';
import {
  AccountingErrorCode,
  AccountingFilter,
  AccountingPage,
  AccountingSubtype,
  AccountType,
  ChargeType,
  CreditAccountKind,
  CreditCall,
  CreditMode,
  JobPhase,
  JobStatusFilter,
  TransactionType,
  WindowStatus,
} from './types';

import type { Rule } from 'antd/es/form';
import type { ZodType } from 'zod';
import type { FormModalField } from '../../shared/form-modal';
import type { TMeterPart, TMeterTone } from '../../shared/stacked-meter/types';
import type { TStatusTone } from '../../shared/status-pill';
import type {
  TAccount,
  TAccountingFilter,
  TAccountingJob,
  TAccountingPage,
  TAccountStatus,
  TAccountType,
  TChargeType,
  TCreditAccount,
  TCreditAccountKind,
  TCreditCall,
  TCreditValues,
  TDiscount,
  TDiscountPatchBody,
  TDiscountValues,
  TJobPhase,
  TJobReport,
  TJobStatusFilter,
  TJournalEntry,
  TLedgerEntry,
  TPrice,
  TPriceBody,
  TPriceFilters,
  TPriceLists,
  TPriceScope,
  TPriceTier,
  TPriceValues,
  TPricing,
  TProjectAccount,
  TProjectName,
  TTierValues,
  TTransactionType,
  TValidity,
  TVlabAccount,
  TWindowStatus,
} from './types';

export function accountingHref(
  page: TAccountingPage,
  params?: Partial<Record<TAccountingFilter, string>>
) {
  const query = new URLSearchParams(params).toString();
  return `${ADMIN_ROOT}/accounting/${page}${query ? `?${query}` : ''}`;
}

/** Local days as accounting's bounds: `after` is inclusive, `before` exclusive. */
export function dayBounds(from: string, to: string) {
  return {
    after: parseDay(from)?.startOf('day').toISOString(),
    before: parseDay(to)?.add(1, 'day').startOf('day').toISOString(),
  };
}

export const JOB_PHASES: Record<TJobPhase, { label: string; tone: TStatusTone }> = {
  [JobPhase.Created]: { label: 'Created', tone: 'neutral' },
  [JobPhase.Reserved]: { label: 'Reserved', tone: 'neutral' },
  [JobPhase.Running]: { label: 'Running', tone: 'warn' },
  [JobPhase.Finished]: { label: 'Finished', tone: 'good' },
  [JobPhase.Expired]: { label: 'Expired', tone: 'warn' },
  [JobPhase.Cancelled]: { label: 'Cancelled', tone: 'neutral' },
};

export const JOB_STATUS_OPTIONS: Array<{ value: TJobStatusFilter; label: string }> = [
  { value: JobStatusFilter.Open, label: 'Open' },
  { value: JobStatusFilter.Finished, label: 'Finished' },
  { value: JobStatusFilter.Cancelled, label: 'Cancelled' },
];

export const jobPhase = (job: TAccountingJob): TJobPhase =>
  match(job)
    .with({ cancelled_at: P.string, finished_at: P.string }, () => JobPhase.Expired)
    .with({ cancelled_at: P.string }, () => JobPhase.Cancelled)
    .with({ finished_at: P.string }, () => JobPhase.Finished)
    .with({ started_at: P.string }, () => JobPhase.Running)
    .with({ reserved_at: P.string }, () => JobPhase.Reserved)
    .otherwise(() => JobPhase.Created);

export const ACCOUNT_TYPE_LABELS: Record<TAccountType, string> = {
  [AccountType.System]: 'System',
  [AccountType.VirtualLab]: 'Virtual lab',
  [AccountType.Project]: 'Project',
  [AccountType.Reservation]: 'Reservation',
};

export const TRANSACTION_LABELS: Record<TTransactionType, string> = {
  [TransactionType.TopUp]: 'Top-up',
  [TransactionType.AssignBudget]: 'Assign budget',
  [TransactionType.ReverseBudget]: 'Reverse budget',
  [TransactionType.MoveBudget]: 'Move budget',
  [TransactionType.Reserve]: 'Reserve',
  [TransactionType.Release]: 'Release',
  [TransactionType.ChargeOneshot]: 'Charge (one-shot)',
  [TransactionType.ChargeLongrun]: 'Charge (long-running)',
  [TransactionType.ChargeStorage]: 'Charge (storage)',
  [TransactionType.OverchargeRefund]: 'Overcharge refund',
  [TransactionType.ManualRefund]: 'Manual refund',
  [TransactionType.Deplete]: 'Deplete',
};

/** Every transaction type, for a filter: each keeps its own name, unlike the three moves. */
export const TRANSACTION_OPTIONS = Object.values(TransactionType).map((value) => ({
  value,
  label: TRANSACTION_LABELS[value],
}));

/** The query params a lab or project page's tabs own; switching tabs clears them. */
export const TAB_PARAMS = [
  ...gridParams(undefined, 'subscriptions', 'payments', 'discounts', 'prices'),
  AccountingFilter.Project,
  'subtype',
  'status',
  'from',
  'to',
  'job',
  'account',
  'side',
  'type',
  'entry',
];

/** What each movement is called on the lab and project pages. */
export const MOVEMENT_NAMES: Record<TTransactionType, string> = {
  [TransactionType.TopUp]: 'Top up',
  [TransactionType.AssignBudget]: 'Move',
  [TransactionType.ReverseBudget]: 'Move',
  [TransactionType.MoveBudget]: 'Move',
  [TransactionType.Reserve]: 'Reserve',
  [TransactionType.Release]: 'Release',
  [TransactionType.ChargeOneshot]: 'Charge, one shot',
  [TransactionType.ChargeLongrun]: 'Charge, long run',
  [TransactionType.ChargeStorage]: 'Charge, storage',
  [TransactionType.OverchargeRefund]: 'Refund, overcharge',
  [TransactionType.ManualRefund]: 'Refund',
  [TransactionType.Deplete]: 'Take back',
};

/** Debited ledgers carry a negative amount. */
export function splitLedgers(ledgers: TLedgerEntry[]) {
  const debited = ledgers.filter((ledger) => ledger.amount.startsWith('-'));
  const credited = ledgers.filter((ledger) => !ledger.amount.startsWith('-'));
  return { debited, credited };
}

const SCOPE_FILTERS: Partial<Record<TAccountType, TAccountingFilter>> = {
  [AccountType.VirtualLab]: AccountingFilter.Vlab,
  [AccountType.Project]: AccountingFilter.Project,
};

export function accountLinks({ id, account_type: type }: TAccount) {
  const journal = {
    label: 'Journal',
    href: accountingHref(AccountingPage.Journal, { [AccountingFilter.Account]: id }),
  };
  const scope = SCOPE_FILTERS[type];
  if (!scope) return [journal];
  return [
    { label: 'Jobs', href: accountingHref(AccountingPage.Jobs, { [scope]: id }) },
    journal,
    { label: 'Report', href: accountingHref(AccountingPage.Reports, { [scope]: id }) },
    ...(type === AccountType.VirtualLab
      ? [
          {
            label: 'Prices',
            href: accountingHref(AccountingPage.Prices, { [AccountingFilter.Vlab]: id }),
          },
          {
            label: 'Discounts',
            href: accountingHref(AccountingPage.Discounts, { [AccountingFilter.Vlab]: id }),
          },
        ]
      : []),
  ];
}

/** Checks a filled-in value as the proxy's schema will. */
export const schemaRule = (schema: ZodType): Rule => ({
  validator: async (_, value?: string | null) => {
    if (value == null || value === '') return;
    const parsed = schema.safeParse(value);
    if (!parsed.success) throw new Error(parsed.error.issues[0].message);
  },
});

/** An amount of credits, held as a string and checked as the proxy will. */
export const amountField = ({
  optional = false,
  extra,
}: {
  optional?: boolean;
  extra?: string;
} = {}): FormModalField => ({
  name: 'amount',
  label: 'Amount',
  kind: FormFieldKind.Amount,
  placeholder: '0.00',
  extra,
  rules: [{ required: !optional, message: 'Required' }, schemaRule(Amount)],
});

export const isOutcomeUnknown = (error: unknown) =>
  error instanceof ApiError && error.cause?.code === AccountingErrorCode.OutcomeUnknown;

export const isPartlyDone = (error: unknown) =>
  error instanceof ApiError && error.cause?.code === AccountingErrorCode.PartlyDone;

/** After these, sending the same form again would repeat what went through. */
export const closesDialog = (error: unknown) => isOutcomeUnknown(error) || isPartlyDone(error);

const STATUS_ACCOUNT_TYPES: TAccountType[] = [AccountType.VirtualLab, AccountType.Project];

export function describeStatusChange({ accounts, open_job_ids: openJobs }: TAccountStatus) {
  const shown = accounts.filter((account) => STATUS_ACCOUNT_TYPES.includes(account.account_type));
  const [first] = shown;
  const changed = `${first?.enabled ? 'Enabled' : 'Disabled'} ${shown.length} ${shown.length === 1 ? 'account' : 'accounts'}`;
  if (!openJobs.length || first?.enabled) return changed;
  return `${changed}. ${openJobs.length} open ${openJobs.length === 1 ? 'job' : 'jobs'} can't be charged until it's enabled again.`;
}

export const reportUsage = (report: TJobReport) =>
  match(report)
    .with({ type: ChargeType.Oneshot }, ({ count }) => `${count} units`)
    .with({ type: ChargeType.Longrun }, ({ duration }) => formatDurationFromSeconds(duration))
    .with(
      { type: ChargeType.Storage },
      ({ size, duration }) => `${formatBytes(size)} for ${formatDurationFromSeconds(duration)}`
    )
    .otherwise(() => '');

function trimDecimal(whole: string, fraction: string) {
  const integer = whole.replace(/^0+(?=\d)/, '') || '0';
  const decimals = fraction.replace(/0+$/, '');
  return decimals ? `${integer}.${decimals}` : integer;
}

/** Moves the decimal point of a non-negative decimal string, right for positive `places`. */
export function shiftDecimal(value: string, places: number) {
  const [whole, fraction = ''] = value.split('.');
  const digits = whole + fraction;
  const point = whole.length + places;
  const padded = point < 0 ? '0'.repeat(-point) + digits : digits.padEnd(point, '0');
  const at = Math.max(point, 0);
  return trimDecimal(padded.slice(0, at), padded.slice(at));
}

const EXPONENT = /^(\d+(?:\.\d*)?)[eE]([+-]?\d+)$/;

/** Accounting writes small decimals as `1E-7`; this is `0.0000001`. */
export function plainDecimal(value: string) {
  const exponent = EXPONENT.exec(value);
  return exponent ? shiftDecimal(exponent[1], Number(exponent[2])) : shiftDecimal(value, 0);
}

export const fractionToPercent = (fraction: string) => shiftDecimal(plainDecimal(fraction), 2);

export const percentToFraction = (percent: string) => shiftDecimal(percent, -2);

export const windowStatus = ({ valid_from: from, valid_to: to }: TValidity, now = new Date()) =>
  match({ from: new Date(from), to: to ? new Date(to) : null })
    .when(
      ({ to: end }) => end !== null && end <= now,
      () => WindowStatus.Expired
    )
    .when(
      ({ from: start }) => start > now,
      () => WindowStatus.Scheduled
    )
    .otherwise(() => WindowStatus.Active);

export const isCurrent = (window: TValidity) => windowStatus(window) !== WindowStatus.Expired;

export const WINDOW_STATUSES: Record<TWindowStatus, { label: string; tone: TStatusTone }> = {
  [WindowStatus.Scheduled]: { label: 'Scheduled', tone: 'neutral' },
  [WindowStatus.Active]: { label: 'Active', tone: 'good' },
  [WindowStatus.Expired]: { label: 'Expired', tone: 'neutral' },
};

export const percentField = (stored?: string): FormModalField => ({
  name: 'percent',
  label: 'Discount (%)',
  kind: FormFieldKind.Amount,
  placeholder: '20',
  rules: [
    REQUIRED,
    {
      validator: async (_, value?: string | null) => {
        if (value == null || value === '' || value === stored) return;
        if (!Fraction.safeParse(percentToFraction(value)).success) {
          throw new Error('Use a percent from 0 to 100, with at most 4 decimals');
        }
      },
    },
  ],
});

const notPast = (stored?: string): Rule => ({
  validator: async (_, value?: string) => {
    if (value && value !== stored && dayjs(value).isBefore(dayjs().subtract(1, 'minute'))) {
      throw new Error("Can't be in the past");
    }
  },
});

export const startField = (required: boolean, stored?: string): FormModalField => ({
  name: 'valid_from',
  label: 'Starts',
  kind: FormFieldKind.Datetime,
  extra: required ? undefined : 'Empty starts it now.',
  rules: [...(required ? [REQUIRED] : []), notPast(stored)],
});

const inFuture: Rule = {
  validator: async (_, value?: string) => {
    if (value && !dayjs(value).isAfter(dayjs())) throw new Error('Has to be in the future');
  },
};

/** `start` is the stored start, when the form has no start field. */
export function endField(start?: string, required = false): FormModalField {
  return {
    name: 'valid_to',
    label: 'Ends',
    kind: FormFieldKind.Datetime,
    extra: required ? undefined : 'Empty never ends.',
    ...(!start && { dependencies: ['valid_from'] }),
    rules: [
      ...(required ? [REQUIRED] : []),
      inFuture,
      start
        ? afterDate(start, 'start')
        : ({ getFieldValue }) => afterDate(getFieldValue('valid_from'), 'start'),
    ],
  };
}

const START_AHEAD_MINUTES = 5;

export const startsAhead: Rule = {
  validator: async (_, value?: string) => {
    if (value && dayjs(value).isBefore(dayjs().add(START_AHEAD_MINUTES, 'minute'))) {
      throw new Error(
        `Has to start at least ${START_AHEAD_MINUTES} minutes from now, so the old price can end then`
      );
    }
  },
};

export const TIER_END: Rule[] = [
  REQUIRED,
  { type: 'number', max: MAX_QUANTITY, message: `At most ${MAX_QUANTITY}` },
];

export const afterPrevious =
  (index: number): Rule =>
  ({ getFieldValue }) => ({
    validator: async (_, value?: number | null) => {
      const from = index === 0 ? 0 : getFieldValue(['tiers', index - 1, 'to']);
      if (value != null && from != null && value <= from) {
        throw new Error(`Has to be more than ${from}`);
      }
    },
  });

export const discountSummary = (discount: TDiscount) =>
  `${fractionToPercent(discount.discount)}% from ${formatDateTime(discount.valid_from)}${
    discount.valid_to ? ` to ${formatDateTime(discount.valid_to)}` : ', no end'
  }`;

/** The discount that applies now: of those in their dates, the one that started last. */
export const currentDiscount = (discounts: TDiscount[], now = new Date()) =>
  discounts
    .filter((discount) => windowStatus(discount, now) === WindowStatus.Active)
    .sort((a, b) => Date.parse(b.valid_from) - Date.parse(a.valid_from))[0] ?? null;

export const currentDiscountText = (discount: TDiscount | null) =>
  discount
    ? `${fractionToPercent(discount.discount)}%${
        discount.valid_to ? ` until ${formatDateTime(discount.valid_to)}` : ', no end date'
      }`
    : 'None';

export function discountUpdate(
  discount: TDiscount,
  values: Partial<TDiscountValues>
): TDiscountPatchBody {
  const next = {
    ...(values.percent !== undefined && { discount: percentToFraction(values.percent) }),
    ...(values.valid_from !== undefined && { valid_from: values.valid_from }),
    valid_to: values.valid_to ?? null,
  };
  return changedFields(next, {
    discount: plainDecimal(discount.discount),
    valid_from: discount.valid_from,
    valid_to: discount.valid_to,
  });
}

export const SERVICE_TYPE_LABELS: Record<TChargeType, string> = {
  [ChargeType.Oneshot]: 'One-shot',
  [ChargeType.Longrun]: 'Long-running',
  [ChargeType.Storage]: 'Storage',
};

export const SERVICE_TYPE_OPTIONS = Object.values(ChargeType).map((value) => ({
  value,
  label: SERVICE_TYPE_LABELS[value],
}));

export const SUBTYPE_OPTIONS = Object.values(AccountingSubtype).map((value) => ({
  value,
  label: value,
}));

const FREE_ABOVE: TTierValues = { to: null, fixed_cost: '0', multiplier: '0' };

// The form's last row is always open: a closed last tier gets a free one after it, as stored.
function tierValues(tiers: TPriceTier[], type: TChargeType): TTierValues[] {
  const values = tiers.map(({ max_quantity: max, fixed_cost: fixed, multiplier }) => ({
    to: max,
    fixed_cost: plainDecimal(fixed),
    multiplier: plainDecimal(multiplier),
  }));
  const closed =
    type !== ChargeType.Storage &&
    tiers.length > 0 &&
    tiers[tiers.length - 1].max_quantity !== null;
  return closed ? [...values, FREE_ABOVE] : values;
}

function priceTiers(tiers: TTierValues[], serviceType: TChargeType): TPriceTier[] {
  const last = tiers.length - 1;
  return tiers.map((tier, index) => ({
    min_quantity: index === 0 ? 0 : (tiers[index - 1].to ?? 0),
    max_quantity: index === last ? null : (tier.to ?? null),
    fixed_cost: serviceType === ChargeType.Storage ? '0' : tier.fixed_cost || '0',
    multiplier: tier.multiplier || '0',
  }));
}

/** An empty start is now; `vlabId` null makes the default price. */
export const priceBody = (values: TPriceValues, vlabId: string | null): TPriceBody => ({
  service_type: values.service_type,
  service_subtype: values.service_subtype,
  valid_from: values.valid_from ?? new Date().toISOString(),
  valid_to: values.valid_to ?? null,
  vlab_id: vlabId,
  tiers: priceTiers(values.tiers, values.service_type),
});

export const priceValues = (price: TPrice): TPriceValues => ({
  service_type: price.service_type,
  service_subtype: price.service_subtype,
  valid_from: price.valid_from,
  valid_to: price.valid_to ?? undefined,
  tiers: tierValues(chargedTiers(price), price.service_type),
});

const COST_SCALE = 30;

const tenTo = (power: number) => BigInt(`1${'0'.repeat(power)}`);

function scaled(value: string) {
  const [whole, fraction = ''] = plainDecimal(value).split('.');
  return BigInt(whole + fraction.slice(0, COST_SCALE).padEnd(COST_SCALE, '0'));
}

/** Accounting's tier rule, exact, rounded to cents half to even as its journal prints them. */
export function tierCost(tiers: TPriceTier[], quantity: bigint) {
  const total = tiers.reduce((sum, { min_quantity: min, max_quantity: max, ...tier }) => {
    const start = BigInt(min);
    const end = max === null || BigInt(max) > quantity ? quantity : BigInt(max);
    if (end <= start) return sum;
    return sum + scaled(tier.fixed_cost) + scaled(tier.multiplier) * (end - start);
  }, BigInt(0));
  const cent = tenTo(COST_SCALE - 2);
  const [down, rest] = [total / cent, total % cent];
  const up =
    rest * BigInt(2) > cent || (rest * BigInt(2) === cent && down % BigInt(2) === BigInt(1));
  const cents = up ? down + BigInt(1) : down;
  const hundred = BigInt(100);
  return `${cents / hundred}.${String(cents % hundred).padStart(2, '0')}`;
}

const HOUR = 3600;
const GIB_MONTH = BigInt(2 ** 30) * BigInt(30 * 24 * HOUR);

/** Usage to show a price's cost for, in accounting's units for each service type. */
export const COST_EXAMPLES: Record<TChargeType, Array<{ label: string; quantity: bigint }>> = {
  [ChargeType.Oneshot]: [1, 10, 100, 1000].map((count) => ({
    label: `${count} ${count === 1 ? 'unit' : 'units'}`,
    quantity: BigInt(count),
  })),
  [ChargeType.Longrun]: [
    { label: '1 hour on a small instance', quantity: BigInt(HOUR) },
    { label: '1 day on a small instance', quantity: BigInt(24 * HOUR) },
    { label: '1 hour on a full node', quantity: BigInt(4 * HOUR) },
  ],
  [ChargeType.Storage]: [
    { label: '1 GiB for 30 days', quantity: GIB_MONTH },
    { label: '100 GiB for 30 days', quantity: BigInt(100) * GIB_MONTH },
  ],
};

/** The tiers accounting charges by: storage takes only the first tier's rate, and a tier with no width charges nothing. */
export const chargedTiers = ({ service_type: type, tiers }: TPricing): TPriceTier[] =>
  type === ChargeType.Storage && tiers.length
    ? [{ ...tiers[0], max_quantity: null, fixed_cost: '0' }]
    : tiers.filter(({ min_quantity: min, max_quantity: max }) => max === null || max > min);

export const rateUnit = (type?: TChargeType) =>
  type === ChargeType.Storage ? 'byte-second' : 'unit';

export function tierSummary(price: TPricing) {
  const tiers = chargedTiers(price);
  if (tiers.length !== 1) return tiers.length ? `${tiers.length} tiers` : '—';
  const [{ fixed_cost: fixed, multiplier }] = tiers;
  const rate = `${plainDecimal(multiplier)} per ${rateUnit(price.service_type)}`;
  return /[1-9]/.test(plainDecimal(fixed)) ? `${plainDecimal(fixed)} + ${rate}` : rate;
}

/** The list filters for prices on the same footing: this lab's, or the default. */
export const priceKey = ({
  service_type: type,
  service_subtype: subtype,
  vlab_id: vlabId,
}: TPriceScope): TPriceFilters => ({
  service_type: type,
  service_subtype: subtype,
  ...(vlabId ? { vlab_id: vlabId } : { only_default: true }),
});

/** The price accounting uses at `at`: lists come newest start first, which is its order. */
export const priceAt = (prices: TPrice[], at: Date, except?: number) =>
  prices.find((price) => price.id !== except && windowStatus(price, at) === WindowStatus.Active);

export function checkPriceAfter(
  lists: TPrice[][],
  end: string | null,
  except?: number,
  advice = 'Add the next price first.'
) {
  if (!end || lists.some((prices) => priceAt(prices, new Date(end), except))) return;
  throw new ApiError(
    `No other price would apply from ${formatDateTime(end)}, so jobs of this subtype couldn't start. ${advice}`,
    { status: 400 }
  );
}

const sameInstant = (a: string | null, b: string | null) =>
  (a ? Date.parse(a) : null) === (b ? Date.parse(b) : null);

const lapsesBetween = (lists: TPrice[][], from: string, to: string | null) => [
  from,
  ...lists
    .flat()
    .flatMap(({ valid_to: end }) =>
      end && Date.parse(end) > Date.parse(from) && (!to || Date.parse(end) < Date.parse(to))
        ? [end]
        : []
    )
    .sort((a, b) => Date.parse(a) - Date.parse(b)),
];

/** Ending `price` at `end`: every other price lapsing in the time it stops covering needs a successor. */
export function checkPriceEnd(lists: TPrice[][], price: TPrice, end: string | null) {
  if (!end || (price.valid_to && Date.parse(end) >= Date.parse(price.valid_to))) return;
  for (const at of lapsesBetween(lists, end, price.valid_to)) checkPriceAfter(lists, at, price.id);
}

export const editMoves = (price: TPrice, next: TPriceBody) => ({
  later: Date.parse(next.valid_from) > Date.parse(price.valid_from),
  endMoved: !sameInstant(next.valid_to, price.valid_to),
});

const KEEP_START = 'Keep the earlier start, or add a price for that time first.';

/** A scheduled price's edit: a later start mustn't open a gap, nor a new end leave none after it. */
export function checkPriceEdit({ lists, truncated }: TPriceLists, price: TPrice, next: TPriceBody) {
  const { later, endMoved } = editMoves(price, next);
  if (later && truncated) {
    throw new ApiError(
      "There are too many prices for this subtype to check that a later start leaves no gap, so it can't move later here.",
      { status: 400 }
    );
  }
  const justBefore = new Date(Date.parse(price.valid_from) - 1);
  if (later && lists.some((prices) => priceAt(prices, justBefore, price.id))) {
    for (const at of lapsesBetween(lists, price.valid_from, next.valid_from)) {
      checkPriceAfter(lists, at, price.id, KEEP_START);
    }
  }
  if (endMoved) checkPriceEnd(lists, price, next.valid_to);
}

const toCents = (amount: string) => Math.round(Number(amount) * 100);

/** "12,550.5" for an amount of credits. */
export const formatCredits = (amount: string) => formatNumber(Number(amount));

export const holdsAny = (amount: string) => toCents(amount) > 0;

/** Accounting's amounts have two decimals, so they add up in cents. */
export const sumCredits = (amounts: string[]) =>
  (amounts.reduce((sum, amount) => sum + toCents(amount), 0) / 100).toFixed(2);

const holdsCredits = (account: TCreditAccount) =>
  toCents(account.balance) + toCents(account.held) > 0;

/** One account as the Credits cards list it; a plain account holds nothing for jobs. */
export const creditAccountOf = (
  account: TVlabAccount,
  kind: TCreditAccountKind,
  name: string
): TCreditAccount => ({
  id: account.id,
  kind,
  name,
  balance: account.balance,
  held: '0.00',
  enabled: account.enabled,
  deleted: false,
});

/** The Disable / Enable item: a project can't be enabled while its lab is disabled. */
export const statusMenuAction = (enabled: boolean, labEnabled: boolean) => ({
  label: match({ enabled, labEnabled })
    .with({ enabled: true }, () => 'Disable account')
    .with({ labEnabled: true }, () => 'Enable account')
    .otherwise(() => 'Enable the lab first'),
  disabled: !enabled && !labEnabled,
});

/** The lab account first, then its projects by balance. */
export function creditAccounts(
  lab: TVlabAccount,
  projects: TProjectAccount[],
  names: Map<string, TProjectName>
): TCreditAccount[] {
  const rows = projects
    .map((project) => ({
      id: project.id,
      kind: CreditAccountKind.Project,
      name: names.get(project.id)?.name ?? project.name,
      balance: project.balance,
      held: project.reservation,
      enabled: project.enabled,
      deleted: names.get(project.id)?.deleted ?? false,
    }))
    .sort(
      (a, b) =>
        toCents(b.balance) - toCents(a.balance) ||
        toCents(b.held) - toCents(a.held) ||
        a.name.localeCompare(b.name)
    );

  return [creditAccountOf(lab, CreditAccountKind.Lab, 'Lab account'), ...rows];
}

/** Deleted projects that hold nothing are counted, not listed. */
export function foldDeletedEmpty(accounts: TCreditAccount[]) {
  return {
    listed: accounts.filter((account) => !account.deleted || holdsCredits(account)),
    folded: accounts.filter((account) => account.deleted && !holdsCredits(account)),
  };
}

const NAMED_PROJECT_TONES: TMeterTone[] = [MeterTone.Deep, MeterTone.Mid, MeterTone.Light];

/** The meter names the three largest projects and sums the rest into Other projects. */
export function creditTones(accounts: TCreditAccount[]) {
  const named = accounts
    .filter((account) => account.kind === CreditAccountKind.Project && toCents(account.balance) > 0)
    .slice(0, NAMED_PROJECT_TONES.length);
  return new Map<string, TMeterTone>(
    accounts.map((account) => [
      account.id,
      account.kind === CreditAccountKind.Lab
        ? MeterTone.Ink
        : (NAMED_PROJECT_TONES[named.indexOf(account)] ?? MeterTone.Muted),
    ])
  );
}

export function creditParts(accounts: TCreditAccount[]): TMeterPart[] {
  const tones = creditTones(accounts);
  const value = (amounts: string[]) => Number(sumCredits(amounts));
  const named = accounts.filter((account) => tones.get(account.id) !== MeterTone.Muted);
  const others = accounts.filter((account) => tones.get(account.id) === MeterTone.Muted);

  return [
    ...named.map((account) => ({
      key: account.id,
      label: account.name,
      value: value([account.balance]),
      tone: tones.get(account.id) ?? MeterTone.Muted,
    })),
    {
      key: 'others',
      label: 'Other projects',
      value: value(others.map((account) => account.balance)),
      tone: MeterTone.Muted,
    },
    {
      key: 'held',
      label: 'Held for running jobs',
      value: value(accounts.map((account) => account.held)),
      tone: MeterTone.Hatched,
    },
  ];
}

export const creditTotal = (accounts: TCreditAccount[]) =>
  sumCredits(accounts.flatMap((account) => [account.balance, account.held]));

/** What taking back the whole lab moves: disabled projects and every reserve keep theirs. */
export const takeBackTotal = (accounts: TCreditAccount[]) =>
  sumCredits(
    accounts
      .filter((account) => account.kind === CreditAccountKind.Lab || account.enabled)
      .map((account) => account.balance)
  );

/** A lab's projects as Select options. */
export const projectOptions = (names: Map<string, TProjectName>) =>
  [...names].map(([id, { name }]) => ({ value: id, label: name }));

export const jobTitle = (job: { id: string; name: string | null }) =>
  job.name || `Job ${job.id.slice(0, 8)}`;

/** A left click with no modifier key, which opens a row's drawer instead of following its link. */
export const isPlainClick = (event: {
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}) => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

export const movementName = (entry: TJournalEntry) =>
  MOVEMENT_NAMES[entry.transaction_type] ?? entry.transaction_type;

/** What an entry moves: the sum of its credited side. */
export const creditedAmount = (entry: TJournalEntry) =>
  sumCredits(splitLedgers(entry.ledgers).credited.map(({ amount }) => amount));

/** A project's reserve account, read from one of its reserve entries. */
export const reserveIdFrom = (entry: TJournalEntry | undefined) =>
  entry?.ledgers.find((ledger) => ledger.account_type === AccountType.Reservation)?.account_id ??
  null;

/** `known` names the lab's own accounts; others keep accounting's name. */
export const ledgerAccountName = (ledger: TLedgerEntry, known: Map<string, string>) =>
  known.get(ledger.account_id) ??
  (ledger.account_type === AccountType.System ? 'System' : ledger.account_name);

/** What Manage credits offers in each mode: disabled accounts take no write, deleted ones give only. */
export function offeredAccounts(
  mode: TCreditValues['mode'],
  accounts: TCreditAccount[],
  from?: string
) {
  const open = accounts.filter((account) => account.enabled);
  const receiving = open.filter((account) => !account.deleted);
  const giving = open.filter((account) => holdsAny(account.balance));

  return match(mode)
    .with(CreditMode.Add, () => ({ from: [], to: receiving }))
    .with(CreditMode.Move, () => ({
      from: giving,
      to: receiving.filter(
        (account) =>
          account.id !== from &&
          // The lab moves only to its projects.
          !(
            account.kind === CreditAccountKind.Lab &&
            accounts.find(({ id }) => id === from)?.kind === CreditAccountKind.Lab
          )
      ),
    }))
    .with(CreditMode.TakeBack, () => ({
      from: open.filter(
        (account) => account.kind === CreditAccountKind.Lab || holdsAny(account.balance)
      ),
      to: [],
    }))
    .exhaustive();
}

/** Take back empties what it takes from: a project, or the lab with its enabled projects. */
export function takeBackAmount(accounts: TCreditAccount[], from?: string) {
  const account = accounts.find(({ id }) => id === from);
  if (!account) return '0.00';
  return account.kind === CreditAccountKind.Lab ? takeBackTotal(accounts) : account.balance;
}

export const labAccountOf = (accounts: TCreditAccount[]) =>
  accounts.find(({ kind }) => kind === CreditAccountKind.Lab);

export function creditCall(
  { mode, from, to, amount = '' }: TCreditValues,
  accounts: TCreditAccount[]
): TCreditCall | null {
  const lab = labAccountOf(accounts);
  const source = accounts.find(({ id }) => id === from);
  const target = accounts.find(({ id }) => id === to);
  if (!lab) return null;
  const vlab_id = lab.id;

  return match({ mode, source: source?.kind, target: target?.kind })
    .with({ mode: CreditMode.Add, target: CreditAccountKind.Lab }, () => ({
      call: CreditCall.TopUp,
      body: { vlab_id, amount },
    }))
    .with({ mode: CreditMode.Add, target: CreditAccountKind.Project }, () => ({
      call: CreditCall.Grant,
      body: { proj_id: target?.id ?? '', amount },
    }))
    .with(
      { mode: CreditMode.Move, source: CreditAccountKind.Lab, target: CreditAccountKind.Project },
      () => ({ call: CreditCall.Assign, body: { vlab_id, proj_id: target?.id ?? '', amount } })
    )
    .with(
      { mode: CreditMode.Move, source: CreditAccountKind.Project, target: CreditAccountKind.Lab },
      () => ({ call: CreditCall.Reverse, body: { vlab_id, proj_id: source?.id ?? '', amount } })
    )
    .with(
      {
        mode: CreditMode.Move,
        source: CreditAccountKind.Project,
        target: CreditAccountKind.Project,
      },
      () => ({
        call: CreditCall.Move,
        body: { vlab_id, debited_from: source?.id ?? '', credited_to: target?.id ?? '', amount },
      })
    )
    .with({ mode: CreditMode.TakeBack, source: CreditAccountKind.Lab }, () => ({
      call: CreditCall.DepleteLab,
      body: { vlab_id },
    }))
    .with({ mode: CreditMode.TakeBack, source: CreditAccountKind.Project }, () => ({
      call: CreditCall.DepleteProject,
      body: { proj_id: source?.id ?? '' },
    }))
    .otherwise(() => null) as TCreditCall | null;
}

/** The button names the action and its amount. */
export function creditButtonLabel(values: TCreditValues, accounts: TCreditAccount[]) {
  const amount = (value: string | undefined) => (value ? ` ${formatCredits(value)}` : '');
  const target = accounts.find(({ id }) => id === values.to);

  return match(values.mode)
    .with(CreditMode.Add, () =>
      target?.kind === CreditAccountKind.Project
        ? `Add${amount(values.amount)} to ${target.name}`
        : `Top up${amount(values.amount)}`
    )
    .with(CreditMode.Move, () => `Move${amount(values.amount)}`)
    .with(
      CreditMode.TakeBack,
      () => `Take back${values.from ? amount(takeBackAmount(accounts, values.from)) : ''}`
    )
    .exhaustive();
}
