import { describe, expect, it } from 'vitest';

import {
  creditAccounts,
  creditParts,
  creditTones,
  creditTotal,
  foldDeletedEmpty,
  ledgerAccountName,
  reserveIdFrom,
  sumCredits,
  takeBackTotal,
} from '@/admin/sections/accounting/helpers';
import { AccountType, CreditAccountKind, TransactionType } from '@/admin/sections/accounting/types';
import { MeterTone } from '@/admin/shared/stacked-meter/types';

import type {
  TJournalEntry,
  TProjectAccount,
  TProjectName,
  TVlabAccount,
} from '@/admin/sections/accounting/types';

const STAMP = '2026-12-01T10:00:00Z';

const LAB: TVlabAccount = {
  id: 'lab-1',
  name: 'Blue lab',
  balance: '4200.00',
  enabled: true,
  created_at: STAMP,
  updated_at: STAMP,
};

const project = (
  id: string,
  balance: string,
  reservation = '0.00',
  enabled = true
): TProjectAccount => ({
  id,
  vlab_id: LAB.id,
  name: `accounting ${id}`,
  balance,
  reservation,
  enabled,
  created_at: STAMP,
  updated_at: STAMP,
});

const NAMES = new Map<string, TProjectName>([
  ['ca1', { name: 'CA1 microcircuit', deleted: false }],
  ['old', { name: 'Old study', deleted: true }],
  ['gone', { name: 'Gone study', deleted: true }],
]);

describe('sumCredits', () => {
  it('adds two-decimal amounts without float drift', () => {
    expect(sumCredits(['0.10', '0.20'])).toBe('0.30');
    expect(sumCredits(['1000.00', '-250.50'])).toBe('749.50');
    expect(sumCredits([])).toBe('0.00');
  });
});

describe('creditAccounts', () => {
  it('puts the lab account first and the projects by balance, named by virtual-lab-api', () => {
    const accounts = creditAccounts(
      LAB,
      [project('small', '10.00'), project('ca1', '5100.00', '700.00'), project('old', '20.00')],
      NAMES
    );

    expect(accounts.map(({ id }) => id)).toEqual(['lab-1', 'ca1', 'old', 'small']);
    expect(accounts[0]).toMatchObject({ kind: CreditAccountKind.Lab, name: 'Lab account' });
    expect(accounts[1]).toMatchObject({ name: 'CA1 microcircuit', held: '700.00' });
    expect(accounts[2]).toMatchObject({ name: 'Old study', deleted: true });
    expect(accounts[3]).toMatchObject({ name: 'accounting small', deleted: false });
  });
});

describe('foldDeletedEmpty', () => {
  it('keeps a deleted project that holds credits and counts the empty ones', () => {
    const accounts = creditAccounts(
      LAB,
      [project('old', '20.00'), project('gone', '0.00'), project('ca1', '0.00')],
      NAMES
    );
    const { listed, folded } = foldDeletedEmpty(accounts);

    expect(listed.map(({ id }) => id)).toEqual(['lab-1', 'old', 'ca1']);
    expect(folded.map(({ id }) => id)).toEqual(['gone']);
  });

  it('keeps a deleted project whose reserve still holds credits', () => {
    const accounts = creditAccounts(LAB, [project('gone', '0.00', '5.00')], NAMES);
    expect(foldDeletedEmpty(accounts).folded).toEqual([]);
  });
});

describe('the credit meter', () => {
  const accounts = creditAccounts(
    LAB,
    [
      project('a', '400.00', '100.00'),
      project('b', '300.00'),
      project('c', '200.00', '50.00'),
      project('d', '100.00'),
      project('e', '50.00'),
      project('empty', '0.00'),
    ],
    new Map()
  );

  it('names the three largest projects and gives the rest one muted tone', () => {
    const tones = creditTones(accounts);
    expect(tones.get('lab-1')).toBe(MeterTone.Ink);
    expect([tones.get('a'), tones.get('b'), tones.get('c')]).toEqual([
      MeterTone.Deep,
      MeterTone.Mid,
      MeterTone.Light,
    ]);
    expect([tones.get('d'), tones.get('e'), tones.get('empty')]).toEqual([
      MeterTone.Muted,
      MeterTone.Muted,
      MeterTone.Muted,
    ]);
  });

  it('sums the other projects and the held credits into their own parts', () => {
    expect(creditParts(accounts).map(({ key, value, tone }) => [key, value, tone])).toEqual([
      ['lab-1', 4200, MeterTone.Ink],
      ['a', 400, MeterTone.Deep],
      ['b', 300, MeterTone.Mid],
      ['c', 200, MeterTone.Light],
      ['others', 150, MeterTone.Muted],
      ['held', 150, MeterTone.Hatched],
    ]);
  });

  it('totals every balance and every held amount', () => {
    expect(creditTotal(accounts)).toBe('5400.00');
  });
});

describe('takeBackTotal', () => {
  it('counts the lab and its enabled projects, never a disabled project or a reserve', () => {
    const accounts = creditAccounts(
      LAB,
      [project('on', '100.00', '40.00'), project('off', '900.00', '0.00', false)],
      new Map()
    );
    expect(takeBackTotal(accounts)).toBe('4300.00');
  });
});

const entry = (ledgers: TJournalEntry['ledgers']): TJournalEntry => ({
  id: 7,
  transaction_datetime: STAMP,
  transaction_type: TransactionType.Reserve,
  job_id: 'job-1',
  price_id: null,
  discount_id: null,
  properties: null,
  ledgers,
});

describe('reserveIdFrom', () => {
  it("reads the reserve account from a reserve entry's ledgers", () => {
    const reserve = entry([
      {
        id: 1,
        account_id: 'ca1',
        account_name: 'CA1',
        account_type: AccountType.Project,
        amount: '-5.00',
      },
      {
        id: 2,
        account_id: 'rsv-1',
        account_name: 'CA1 reservation',
        account_type: AccountType.Reservation,
        amount: '5.00',
      },
    ]);
    expect(reserveIdFrom(reserve)).toBe('rsv-1');
  });

  it('has none for a project that never reserved', () => {
    expect(reserveIdFrom(undefined)).toBeNull();
  });
});

describe('ledgerAccountName', () => {
  const known = new Map([['rsv-1', 'CA1 microcircuit, reserve']]);
  const ledger = (
    account_id: string,
    account_type: TJournalEntry['ledgers'][number]['account_type']
  ) => ({
    id: 1,
    account_id,
    account_name: 'accounting name',
    account_type,
    amount: '1.00',
  });

  it("names the lab's own accounts, the system, and leaves others as accounting has them", () => {
    expect(ledgerAccountName(ledger('rsv-1', AccountType.Reservation), known)).toBe(
      'CA1 microcircuit, reserve'
    );
    expect(ledgerAccountName(ledger('sys', AccountType.System), known)).toBe('System');
    expect(ledgerAccountName(ledger('other', AccountType.Project), known)).toBe('accounting name');
  });
});
