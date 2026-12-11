'use client';

import { ExclamationCircleOutlined } from '@ant-design/icons';
import { match } from 'ts-pattern';

import { Alert, AlertContent, AlertDescription, AlertIcon } from '@/ui/molecules/alert';
import { Button } from '@/ui/molecules/button';
import { Modal } from '@/ui/molecules/modal';

import { goesWithOf } from './helpers';

import type { TDeletePlan } from './types';

const PERMANENT = 'This action cannot be undone.';
const REFUSAL_TITLE = 'Deletion cancelled';

function ErrorNote({ text }: { text: string }) {
  return (
    <Alert variant="destructive" appearance="light">
      <AlertIcon>
        <ExclamationCircleOutlined />
      </AlertIcon>
      <AlertContent>
        <AlertDescription>{text}</AlertDescription>
      </AlertContent>
    </Alert>
  );
}

/** The review before a delete: what goes with the entity, then the confirmation. */
export function EntityDeleteDialog({
  plan,
  noun,
  refusal,
  pending,
  error,
  onConfirm,
  onClose,
}: {
  plan: TDeletePlan;
  noun: string;
  /** why the server refused the confirmed delete; nothing was deleted */
  refusal: string | null;
  pending: boolean;
  error: string | null;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const goes = goesWithOf(plan.items);
  const extras = plan.items.length - 1;
  const confirmLabel = match({ pending, count: plan.items.length })
    .with({ pending: true }, () => 'Deleting...')
    .with({ count: 1 }, () => 'Delete')
    .otherwise(({ count }) => `Delete ${count} items`);
  const close = () => {
    if (!pending) onClose();
  };

  if (refusal) {
    return (
      <Modal
        open
        onClose={close}
        title={REFUSAL_TITLE}
        size="md"
        footer={
          <div className="flex justify-end">
            <Button variant="outline" onClick={close}>
              Close
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4 text-primary-9">
          <p>The linked items changed after this dialog was opened. Nothing was deleted.</p>
          <ErrorNote text={refusal} />
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      open
      onClose={close}
      maskClosable={!pending}
      keyboard={!pending}
      title={`Delete ${plan.name}?`}
      size="md"
      footer={
        <div className="flex justify-end gap-3">
          <Button variant="outline" onClick={close} disabled={pending}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={onConfirm}
            disabled={pending}
            data-testid="entity-delete-confirm"
          >
            {confirmLabel}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4 text-primary-9">
        <p>
          {extras > 0
            ? `The ${noun} and the linked items below will be permanently deleted. ${PERMANENT}`
            : `The ${noun} will be permanently deleted. ${PERMANENT}`}
        </p>

        {goes.length > 0 && (
          <div className="rounded-lg bg-neutral-1 p-4">
            <p className="mb-2 text-sm font-semibold">Also deleted</p>
            <ul className="flex max-h-64 list-disc flex-col gap-1 overflow-auto pl-5 text-sm">
              {goes.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        )}

        {error && <ErrorNote text={error} />}
      </div>
    </Modal>
  );
}
