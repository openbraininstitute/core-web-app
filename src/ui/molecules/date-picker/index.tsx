'use client';

import { RiCalendarLine } from '@remixicon/react';
import { format } from 'date-fns';
import { useEffect, useState } from 'react';

import { Popover, PopoverContent, PopoverTrigger } from '@/ui/molecules/popover';
import { cn } from '@/utils/css-class';
import { preloadable } from '@/utils/preloadable';

import type { DateRange } from 'react-day-picker';
import type { CalendarProps } from '@/ui/molecules/calendar';

const calendar = preloadable<CalendarProps>(() =>
  import('@/ui/molecules/calendar').then((m) => m.Calendar)
);

const DISPLAY_FORMAT = 'MMM d, yyyy';

const TRIGGER_CLASS =
  'flex h-9 w-full items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 text-left text-sm text-primary-8 outline-none transition-colors hover:border-gray-300 focus-visible:border-primary-6';
const POPOVER_CLASS = 'w-auto rounded-2xl border-gray-100 bg-white p-0 shadow-lg';

export interface DatePickerProps {
  value?: Date;
  onChange?: (date: Date | undefined) => void;
  placeholder?: string;
  className?: string;
  disabled?: CalendarProps['disabled'];
}

/** Single-date picker: a trigger showing the selected date, opening a calendar in a popover. */
export function DatePicker({
  value,
  onChange,
  placeholder = 'Pick a date',
  className,
  disabled,
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  useEffect(() => void calendar.preload(), []);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className={cn(TRIGGER_CLASS, !value && 'text-gray-400', className)}>
          <RiCalendarLine size={15} className="shrink-0 text-gray-400" />
          <span className="truncate">{value ? format(value, DISPLAY_FORMAT) : placeholder}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent className={POPOVER_CLASS} align="start">
        <calendar.Component
          mode="single"
          selected={value}
          onSelect={onChange}
          disabled={disabled}
          autoFocus
        />
      </PopoverContent>
    </Popover>
  );
}

export interface DateRangePickerProps {
  value?: DateRange;
  onChange?: (range: DateRange | undefined) => void;
  placeholder?: string;
  className?: string;
  /**
   * Extra classes for the calendar panel, which is portalled to `document.body` and so out of
   * reach of `className`. Needed to set a stacking rank when opened inside another body-level layer.
   */
  contentClassName?: string;
  /** month panes in the calendar popover (default 1, so it fits compact panels) */
  numberOfMonths?: number;
  disabled?: CalendarProps['disabled'];
}

/**
 * Range date picker: a trigger showing "from – to", opening a calendar in a popover.
 * Picking days does not close the popover, so a full range can be built first.
 */
export function DateRangePicker({
  value,
  onChange,
  placeholder = 'Pick a date range',
  className,
  contentClassName,
  numberOfMonths = 1,
  disabled,
}: DateRangePickerProps) {
  const [open, setOpen] = useState(false);
  useEffect(() => void calendar.preload(), []);
  const label = value?.from
    ? value.to
      ? `${format(value.from, DISPLAY_FORMAT)} – ${format(value.to, DISPLAY_FORMAT)}`
      : format(value.from, DISPLAY_FORMAT)
    : placeholder;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={cn(TRIGGER_CLASS, !value?.from && 'text-gray-400', className)}
        >
          <RiCalendarLine size={15} className="shrink-0 text-gray-400" />
          <span className="truncate">{label}</span>
        </button>
      </PopoverTrigger>
      <PopoverContent className={cn(POPOVER_CLASS, contentClassName)} align="end" side="bottom">
        <calendar.Component
          mode="range"
          selected={value}
          onSelect={onChange}
          numberOfMonths={numberOfMonths}
          disabled={disabled}
          autoFocus
        />
      </PopoverContent>
    </Popover>
  );
}
