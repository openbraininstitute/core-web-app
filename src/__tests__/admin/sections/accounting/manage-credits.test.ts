import { describe, expect, it } from 'vitest';

import {
  creditAccounts,
  creditButtonLabel,
  creditCall,
  offeredAccounts,
} from '@/admin/sections/accounting/helpers';
import { CreditMode } from '@/admin/sections/accounting/types';

import type { TCreditValues, TProjectAccount } from '@/admin/sections/accounting/types';

const STAMP = '2026-12-01T10:00:00Z';

const project = (
  id: string,
  balance: string,
  reservation = '0.00',
  enabled = true
): TProjectAccount => ({
  id,
  vlab_id: 'lab-1',
  name: id,
  balance,
  reservation,
  enabled,
  created_at: STAMP,
  updated_at: STAMP,
});

const ACCOUNTS = creditAccounts(
  {
    id: 'lab-1',
    name: 'Blue lab',
    balance: '4200.00',
    enabled: true,
    created_at: STAMP,
    updated_at: STAMP,
  },
  [
    project('ca1', '500.00', '40.00'),
    project('old', '30.00'),
    project('off', '900.00', '0.00', false),
    project('empty', '0.00'),
  ],
  new Map([
    ['ca1', { name: 'CA1 microcircuit', deleted: false }],
    ['old', { name: 'Old study', deleted: true }],
  ])
);

const ids = (accounts: { id: string }[]) => accounts.map(({ id }) => id);

describe('offeredAccounts', () => {
  it('adds only to enabled accounts that are still on the platform', () => {
    expect(ids(offeredAccounts(CreditMode.Add, ACCOUNTS).to)).toEqual(['lab-1', 'ca1', 'empty']);
  });

  it('moves from enabled accounts holding credits, a deleted one included, to the others', () => {
    const offered = offeredAccounts(CreditMode.Move, ACCOUNTS, 'ca1');
    expect(ids(offered.from)).toEqual(['lab-1', 'ca1', 'old']);
    expect(ids(offered.to)).toEqual(['lab-1', 'empty']);
  });

  it('never moves from the lab to the lab', () => {
    expect(ids(offeredAccounts(CreditMode.Move, ACCOUNTS, 'lab-1').to)).toEqual(['ca1', 'empty']);
  });

  it('takes back the whole lab or an enabled project holding credits', () => {
    expect(ids(offeredAccounts(CreditMode.TakeBack, ACCOUNTS).from)).toEqual([
      'lab-1',
      'ca1',
      'old',
    ]);
  });
});

describe('creditCall', () => {
  const cases: Array<[TCreditValues, unknown]> = [
    [
      { mode: CreditMode.Add, to: 'lab-1', amount: '10' },
      { call: 'top-up', body: { vlab_id: 'lab-1', amount: '10' } },
    ],
    [
      { mode: CreditMode.Add, to: 'ca1', amount: '10' },
      { call: 'grant', body: { proj_id: 'ca1', amount: '10' } },
    ],
    [
      { mode: CreditMode.Move, from: 'lab-1', to: 'ca1', amount: '10' },
      { call: 'assign', body: { vlab_id: 'lab-1', proj_id: 'ca1', amount: '10' } },
    ],
    [
      { mode: CreditMode.Move, from: 'ca1', to: 'lab-1', amount: '10' },
      { call: 'reverse', body: { vlab_id: 'lab-1', proj_id: 'ca1', amount: '10' } },
    ],
    [
      { mode: CreditMode.Move, from: 'ca1', to: 'empty', amount: '10' },
      {
        call: 'move',
        body: { vlab_id: 'lab-1', debited_from: 'ca1', credited_to: 'empty', amount: '10' },
      },
    ],
    [
      { mode: CreditMode.TakeBack, from: 'lab-1' },
      { call: 'deplete-lab', body: { vlab_id: 'lab-1' } },
    ],
    [
      { mode: CreditMode.TakeBack, from: 'ca1' },
      { call: 'deplete-project', body: { proj_id: 'ca1' } },
    ],
  ];

  it.each(cases)('maps %o to one accounting call', (values, expected) => {
    expect(creditCall(values, ACCOUNTS)).toEqual(expected);
  });

  it('makes no call until the form names its accounts', () => {
    expect(creditCall({ mode: CreditMode.Move, from: 'ca1' }, ACCOUNTS)).toBeNull();
  });
});

describe('creditButtonLabel', () => {
  it('names the action and the amount', () => {
    expect(creditButtonLabel({ mode: CreditMode.Add, to: 'lab-1', amount: '1000' }, ACCOUNTS)).toBe(
      'Top up 1,000'
    );
    expect(creditButtonLabel({ mode: CreditMode.Add, to: 'ca1', amount: '1000' }, ACCOUNTS)).toBe(
      'Add 1,000 to CA1 microcircuit'
    );
    expect(creditButtonLabel({ mode: CreditMode.Move, amount: '25.5' }, ACCOUNTS)).toBe(
      'Move 25.5'
    );
  });

  it('states the whole total a take-back moves: the lab and its enabled projects', () => {
    expect(creditButtonLabel({ mode: CreditMode.TakeBack, from: 'lab-1' }, ACCOUNTS)).toBe(
      'Take back 4,730'
    );
  });

  it('names no amount to take back before an account is picked', () => {
    expect(creditButtonLabel({ mode: CreditMode.TakeBack }, ACCOUNTS)).toBe('Take back');
  });
});
