import { CloseOutlined, DeleteOutlined, InfoCircleOutlined } from '@ant-design/icons';

import { cn } from '@/utils/css-class';

/** A small round button at the top right of what the form column shows. */
const FORM_HEADER_BUTTON_CLASS =
  'shrink-0 cursor-pointer rounded-full px-2 py-1 text-neutral-3 transition-colors hover:bg-neutral-3/20 hover:text-primary-8';

/** The × at the top right of a block's form, or of a list of blocks to pick from: folds the column away. */
export function CloseFormButton({ onClose }: { onClose: () => void }) {
  return (
    <button
      type="button"
      aria-label="Close"
      data-testid="scan-config-close-form"
      className={FORM_HEADER_BUTTON_CLASS}
      onClick={onClose}
    >
      <CloseOutlined />
    </button>
  );
}

/** The dustbin at the top right of a block picked for a union: takes the pick back. */
export function ResetBlockSelectionButton({ onReset }: { onReset: () => void }) {
  return (
    <button
      type="button"
      aria-label="Reset block selection"
      data-testid="scan-config-reset-block-selection"
      className={FORM_HEADER_BUTTON_CLASS}
      onClick={onReset}
    >
      <DeleteOutlined />
    </button>
  );
}

/** The i at the top right of a list of blocks to pick from: shows or hides the list's description. */
export function InfoToggleButton({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      aria-label={open ? 'Hide description' : 'Show description'}
      aria-pressed={open}
      data-testid="scan-config-info-toggle"
      className={cn(FORM_HEADER_BUTTON_CLASS, open && 'text-primary-8')}
      onClick={onToggle}
    >
      <InfoCircleOutlined />
    </button>
  );
}
