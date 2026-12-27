import { PARTLY_PICKED } from '@/features/data-grid/renderers/table/constants';
import { Checkbox } from '@/ui/molecules/checkbox';
import { cn } from '@/utils/css-class';

import type { IPickKeys } from '@/features/data-grid/renderers/table/types';

const BOX_CLASS =
  'size-[16px] cursor-pointer rounded-[4px] border-(--box-edge) bg-(--table-surface) shadow-none transition-none [--box-edge:color-mix(in_srgb,var(--table-surface),var(--color-primary-9)_30%)] focus:ring-[3px] focus:ring-primary-6/16 disabled:cursor-default disabled:grayscale data-[state=checked]:border-primary-9 data-[state=checked]:bg-primary-9 data-[state=checked]:text-(--table-surface) data-[state=indeterminate]:bg-(--box-edge) data-[state=indeterminate]:text-(--table-surface)';

const TICK = (
  <svg width="10" height="7" viewBox="0 0 10 7" fill="none" aria-hidden="true">
    <path
      d="M1 3.5 3.5 6l5-5"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const DASH = <span className="h-[2px] w-[10px] rounded-[1px] bg-current" />;

const DOT = <span className="size-[8px] rounded-full bg-current" />;

export function SelectBox({
  checked,
  label,
  onPick,
  disabled,
  single = false,
  testId,
  className,
}: {
  checked: boolean | typeof PARTLY_PICKED;
  label: string;
  onPick: (keys: IPickKeys) => void;
  disabled: boolean;
  single?: boolean;
  testId?: string;
  className?: string;
}) {
  const mark = single ? DOT : TICK;
  return (
    <Checkbox
      checked={checked}
      disabled={disabled}
      aria-label={label}
      data-testid={testId}
      onClick={(event) => onPick({ shift: event.shiftKey, meta: event.metaKey || event.ctrlKey })}
      indicator={checked === PARTLY_PICKED ? DASH : mark}
      className={cn(BOX_CLASS, single && 'rounded-full', className)}
    />
  );
}
