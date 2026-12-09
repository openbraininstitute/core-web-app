'use client';

import { Form, Input, InputNumber, Modal, Segmented, Select } from 'antd';
import { useState } from 'react';
import { match } from 'ts-pattern';

import { Button } from '@/ui/molecules/button';

import { FormModalItem, typedNameField } from '../../../shared/form-modal';
import { lockWhilePending } from '../../../shared/form-props';
import { useCapability } from '../../../shell/capability-gate';
import {
  assignBudget,
  depleteProject,
  depleteVlab,
  grantBudget,
  moveBudget,
  reverseBudget,
  topUp,
} from '../api';
import {
  creditButtonLabel,
  creditCall,
  formatCredits,
  holdsAny,
  offeredAccounts,
  schemaRule,
  sumCredits,
  takeBackAmount,
} from '../helpers';
import { Amount } from '../schemas';
import { CreditAccountKind, CreditCall, CreditMode } from '../types';
import { useDialogWrite } from './action-button';

import type { TCreditAccount, TCreditCall, TCreditMode, TCreditValues } from '../types';

const MODES = [
  { value: CreditMode.Add, label: 'Add credits' },
  { value: CreditMode.Move, label: 'Move' },
  { value: CreditMode.TakeBack, label: 'Take back' },
];

const send = (credit: TCreditCall) =>
  match(credit)
    .with({ call: CreditCall.TopUp }, ({ body }) => topUp(body))
    .with({ call: CreditCall.Grant }, ({ body }) => grantBudget(body))
    .with({ call: CreditCall.Assign }, ({ body }) => assignBudget(body))
    .with({ call: CreditCall.Reverse }, ({ body }) => reverseBudget(body))
    .with({ call: CreditCall.Move }, ({ body }) => moveBudget(body))
    .with({ call: CreditCall.DepleteProject }, ({ body }) => depleteProject(body))
    .with({ call: CreditCall.DepleteLab }, ({ body }) => depleteVlab(body))
    .exhaustive();

const options = (accounts: TCreditAccount[], wholeLab = false) =>
  accounts.map((account) => ({
    value: account.id,
    label:
      wholeLab && account.kind === CreditAccountKind.Lab
        ? 'The whole lab and its enabled projects'
        : `${account.name} (${formatCredits(account.balance)})`,
  }));

function BalanceChange({ account, delta }: { account?: TCreditAccount; delta: string }) {
  if (!account) return null;
  return (
    <p>
      {account.name}: {formatCredits(account.balance)} →{' '}
      {formatCredits(sumCredits([account.balance, delta]))}
    </p>
  );
}

function Notes({ values, accounts }: { values: TCreditValues; accounts: TCreditAccount[] }) {
  const source = accounts.find(({ id }) => id === values.from);
  const target = accounts.find(({ id }) => id === values.to);
  const amount = Amount.safeParse(values.amount ?? '').success ? (values.amount ?? '') : '';

  return match(values.mode)
    .with(CreditMode.Add, () => <p>New credits from the system account.</p>)
    .with(CreditMode.Move, () =>
      amount && source && target ? (
        <div>
          <BalanceChange account={source} delta={`-${amount}`} />
          <BalanceChange account={target} delta={amount} />
        </div>
      ) : null
    )
    .with(CreditMode.TakeBack, () => (
      <div className="flex flex-col gap-1">
        <p>
          Returns the whole balance to the system account; taking back part of it isn't possible
          yet. This can't be undone.
        </p>
        {source?.kind === CreditAccountKind.Lab && (
          <p>Disabled projects keep their credits, and nothing held for running jobs moves.</p>
        )}
        {source?.kind === CreditAccountKind.Project && holdsAny(source.held) && (
          <p>
            Its {formatCredits(source.held)} held for running jobs stays; what they don't use comes
            back to the project later.
          </p>
        )}
      </div>
    ))
    .exhaustive();
}

function ManageCreditsDialog({
  accounts,
  labName,
  preselect,
  onClose,
}: {
  accounts: TCreditAccount[];
  labName: string;
  preselect?: string;
  onClose: () => void;
}) {
  const [form] = Form.useForm<TCreditValues & { name?: string }>();
  const values: TCreditValues = Form.useWatch([], form) ?? { mode: CreditMode.Add };
  const offered = offeredAccounts(values.mode, accounts, values.from);
  const { pending, send: write } = useDialogWrite(
    {
      write: (credit: TCreditCall) => send(credit),
      done: 'Credits updated',
      failed: "Couldn't update the credits",
    },
    onClose
  );
  const call = creditCall(values, accounts);
  const nothingToTake =
    values.mode === CreditMode.TakeBack && !holdsAny(takeBackAmount(accounts, values.from));
  const fromLab =
    values.mode === CreditMode.TakeBack &&
    accounts.find(({ id }) => id === values.from)?.kind === CreditAccountKind.Lab;
  const source = accounts.find(({ id }) => id === values.from);

  const changeMode = (mode: TCreditMode) =>
    form.setFieldsValue({
      mode,
      amount: undefined,
      name: undefined,
      from: offeredAccounts(mode, accounts).from.some(({ id }) => id === preselect)
        ? preselect
        : undefined,
      to:
        mode === CreditMode.Add &&
        offeredAccounts(mode, accounts).to.some(({ id }) => id === preselect)
          ? preselect
          : undefined,
    });

  return (
    <Modal
      open
      title="Manage credits"
      okText={creditButtonLabel(values, accounts)}
      okButtonProps={{ danger: values.mode === CreditMode.TakeBack, disabled: nothingToTake }}
      confirmLoading={pending}
      onOk={() => form.submit()}
      {...lockWhilePending(pending, onClose)}
      cancelButtonProps={{ disabled: pending }}
    >
      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        initialValues={{
          mode: CreditMode.Add,
          to: preselect && offered.to.some(({ id }) => id === preselect) ? preselect : undefined,
        }}
        onFinish={() => {
          if (!pending && call) write(call);
        }}
      >
        <Form.Item name="mode" style={{ marginBottom: 24 }}>
          <Segmented<TCreditMode> options={MODES} onChange={changeMode} block />
        </Form.Item>
        {values.mode !== CreditMode.Add && (
          <Form.Item
            name="from"
            label={values.mode === CreditMode.TakeBack ? 'Take back from' : 'From'}
            rules={[{ required: true, message: 'Pick an account' }]}
          >
            <Select
              showSearch
              optionFilterProp="label"
              options={options(offered.from, values.mode === CreditMode.TakeBack)}
              onChange={() => form.setFieldValue('to', undefined)}
            />
          </Form.Item>
        )}
        {values.mode !== CreditMode.TakeBack && (
          <Form.Item name="to" label="To" rules={[{ required: true, message: 'Pick an account' }]}>
            <Select showSearch optionFilterProp="label" options={options(offered.to)} />
          </Form.Item>
        )}
        {values.mode === CreditMode.TakeBack ? (
          <Form.Item label="Amount">
            <Input value={formatCredits(takeBackAmount(accounts, values.from))} disabled />
          </Form.Item>
        ) : (
          <Form.Item
            name="amount"
            label="Amount"
            rules={[
              { required: true, message: 'Required' },
              schemaRule(Amount),
              {
                validator: async (_, amount?: string) => {
                  if (values.mode !== CreditMode.Move || !source || !amount) return;
                  if (Number(amount) > Number(source.balance)) {
                    throw new Error(`${source.name} holds ${formatCredits(source.balance)}`);
                  }
                },
              },
            ]}
          >
            <InputNumber<string> stringMode min="0" placeholder="0.00" className="w-full" />
          </Form.Item>
        )}
        {fromLab && <FormModalItem field={typedNameField(labName, 'lab')} />}
        <div className="text-neutral-4 text-sm">
          <Notes values={values} accounts={accounts} />
        </div>
      </Form>
    </Modal>
  );
}

/** Every credit movement of a lab, from one button on its Credits card. */
export function ManageCredits({
  accounts,
  labName,
  preselect,
}: {
  accounts: TCreditAccount[];
  labName: string;
  /** A project's page opens it on that project. */
  preselect?: string;
}) {
  const [open, setOpen] = useState(false);
  const canWrite = useCapability('accounting.write');
  if (!canWrite) return null;
  const labEnabled = accounts[0]?.enabled ?? false;

  return (
    <>
      <Button
        rounded
        variant="outline"
        size="sm"
        disabled={!labEnabled}
        title={labEnabled ? undefined : 'Enable the lab account first'}
        onClick={() => setOpen(true)}
      >
        Manage credits
      </Button>
      {open && (
        <ManageCreditsDialog
          accounts={accounts}
          labName={labName}
          preselect={preselect}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}
