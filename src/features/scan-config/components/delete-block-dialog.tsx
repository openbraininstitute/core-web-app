'use client';

import { blockLabel } from '@/features/scan-config/components/block-references';
import { Modal } from '@/ui/molecules/modal';

import type { TBlockTarget } from '@/features/scan-config/components/rewrite-block-references';
import type { TConfigSchemaProperties } from '@/features/scan-config/types';

/** Asks before deleting a block that other blocks use, listing them. */
export function DeleteBlockDialog({
  schema,
  name,
  users,
  onCancel,
  onConfirm,
}: {
  schema: TConfigSchemaProperties;
  name: string;
  users: TBlockTarget[];
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal
      open
      onClose={onCancel}
      title={<span className="text-primary-9 text-base font-bold">Delete {name}?</span>}
      closable={false}
      size="auto"
      className="ring-primary-9/5 shadow-primary-9/35 w-[460px] max-w-[calc(100vw-2rem)] rounded-3xl shadow-[0_24px_60px_-16px] ring-1"
      overlayClassName="bg-neutral-1/45 backdrop-blur-md"
      headerClassName="px-6 pt-6 pb-0"
      bodyClassName="max-h-[calc(100vh-4rem)] px-6 pt-0 pb-6"
    >
      <div data-testid="scan-config-delete-block-dialog" className="flex flex-col gap-3 text-sm">
        <span className="text-primary-9">{name} is used by:</span>
        <ul className="max-h-40 overflow-y-auto">
          {users.map((user) => (
            <li key={`${user.dictionary}\n${user.name}`} className="text-primary-9 font-semibold">
              {blockLabel(schema, user)}
            </li>
          ))}
        </ul>
        <span className="text-neutral-4">
          Their references to it will be cleared and fall back to their default.
        </span>
        <div className="mt-1 flex justify-end gap-2">
          <button
            type="button"
            data-testid="scan-config-delete-block-cancel"
            onClick={onCancel}
            className="text-primary-9 rounded-full px-4 py-2 text-sm font-semibold hover:bg-neutral-1"
          >
            Cancel
          </button>
          <button
            type="button"
            data-testid="scan-config-delete-block-confirm"
            onClick={onConfirm}
            className="rounded-full bg-destructive px-5 py-2 text-sm font-semibold text-white"
          >
            Delete
          </button>
        </div>
      </div>
    </Modal>
  );
}
