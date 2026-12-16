'use client';

import { RiArrowLeftSLine, RiArrowRightSLine } from '@remixicon/react';

import { Button } from '@/ui/molecules/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/ui/molecules/select';

import { stepTo } from '../helpers';

import type { TStepOption } from '../types';

const ALL = 'all';

/** A menu of "all" and its options between the previous and the next, as one control. */
export function StepSelect({
  label,
  empty,
  options,
  value,
  onChange,
}: {
  /** What one option is. */
  label: string;
  /** Why there is nothing to choose from; the menu is disabled and says so. */
  empty: string | null;
  options: TStepOption[];
  value: number | null;
  onChange(value: number | null): void;
}) {
  const noun = label.toLowerCase();
  const disabled = empty !== null;
  const step = (by: 1 | -1) =>
    onChange(
      stepTo(
        options.map((o) => o.value),
        value,
        by
      )
    );
  return (
    <div className="flex min-w-56 flex-1">
      <Button
        variant="outline"
        size="sm"
        className="rounded-r-none border-r-0 disabled:opacity-50"
        aria-label={`Previous ${noun}`}
        disabled={disabled}
        onClick={() => step(-1)}
      >
        <RiArrowLeftSLine />
      </Button>
      <Select
        disabled={disabled}
        // Empty while disabled, so the select shows its placeholder.
        value={disabled ? '' : String(value ?? ALL)}
        onValueChange={(next) => onChange(next === ALL ? null : Number(next))}
      >
        <SelectTrigger
          size="sm"
          className="min-w-0 flex-1 justify-start rounded-none border-neutral-2 px-2.5 text-primary-9"
          icoClassName="ml-auto"
          aria-label={label}
          data-testid={`spiny-${noun}-select`}
        >
          <span className="text-neutral-4">{label}</span>
          <span className="min-w-0 truncate">
            <SelectValue placeholder={empty} />
          </span>
        </SelectTrigger>
        <SelectContent className="border-neutral-2 bg-white text-primary-9">
          {!disabled && (
            <>
              <SelectItem value={ALL}>
                All {noun}s ({options.length})
              </SelectItem>
              {options.map((o) => (
                <SelectItem key={o.value} value={String(o.value)} textValue={o.label}>
                  {o.note && <span className="ml-auto pl-3 text-neutral-4">{o.note}</span>}
                </SelectItem>
              ))}
            </>
          )}
        </SelectContent>
      </Select>
      <Button
        variant="outline"
        size="sm"
        className="rounded-l-none border-l-0 disabled:opacity-50"
        aria-label={`Next ${noun}`}
        disabled={disabled}
        onClick={() => step(1)}
      >
        <RiArrowRightSLine />
      </Button>
    </div>
  );
}
