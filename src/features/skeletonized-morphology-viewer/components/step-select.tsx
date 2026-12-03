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

/** A menu of "all" and its options, with the previous and the next beside it. */
export function StepSelect({
  label,
  noun,
  all,
  empty,
  options,
  value,
  onChange,
}: {
  label: string;
  /** What one option is, in the names of the buttons. */
  noun: string;
  all: string;
  /** Why there is nothing to choose from; the menu is disabled and says so. */
  empty: string | null;
  options: TStepOption[];
  value: number | null;
  onChange(value: number | null): void;
}) {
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
    <div className="flex max-w-full min-w-0 items-center gap-2">
      <span className="text-sm text-neutral-4">{label}</span>
      <Select
        disabled={disabled}
        // Empty while disabled, so the select shows its placeholder.
        value={disabled ? '' : String(value ?? ALL)}
        onValueChange={(next) => onChange(next === ALL ? null : Number(next))}
      >
        <SelectTrigger
          size="sm"
          className="w-56 min-w-0 shrink border-neutral-2 text-primary-9"
          aria-label={label}
          data-testid={`spiny-${noun}-select`}
        >
          <SelectValue placeholder={empty} />
        </SelectTrigger>
        <SelectContent className="border-neutral-2 bg-white text-primary-9">
          {!disabled && (
            <>
              <SelectItem value={ALL}>
                {all} ({options.length})
              </SelectItem>
              {options.map((o) => (
                <SelectItem key={o.value} value={String(o.value)}>
                  {o.label}
                </SelectItem>
              ))}
            </>
          )}
        </SelectContent>
      </Select>
      <Button
        variant="outline"
        size="sm"
        aria-label={`Previous ${noun}`}
        disabled={disabled}
        onClick={() => step(-1)}
      >
        <RiArrowLeftSLine />
      </Button>
      <Button
        variant="outline"
        size="sm"
        aria-label={`Next ${noun}`}
        disabled={disabled}
        onClick={() => step(1)}
      >
        <RiArrowRightSLine />
      </Button>
    </div>
  );
}
