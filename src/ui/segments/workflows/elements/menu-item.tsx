'use client';

import { ArrowOpenRight } from '@/components/icons/buttons';
import { Card, CardTitle } from '@/ui/molecules/card';
import { cn } from '@/utils/css-class';

import type { ComponentProps } from 'react';

type Props<T> = {
  title: string;
  value: T;
  /** E2E handle. Titles are product copy and two of them can differ by a suffix. */
  testId?: string;
  group?: string;
  active: boolean;
  disabled: boolean;
  /** superseded by a newer workflow — drops the title to normal weight, card stays fully usable */
  legacy?: boolean;
  onClick: (v: T) => void;
  className?: ComponentProps<'div'>['className'];
};

export function MenuItem<T>({
  group,
  title,
  value,
  disabled,
  active,
  legacy,
  className,
  testId,
  onClick,
}: Props<T>) {
  return (
    <Card
      className={cn(
        'flex flex-col border-0 bg-white px-4 py-2',
        'ring-primary-9/5 shadow-[-3px_6px_16px_color-mix(in_srgb,var(--color-primary-9)_8%,transparent)] ring-1 transition-[box-shadow,transform,background-color] duration-[380ms] ease-out',
        'h-full select-none',
        'focus-visible:outline-primary-9 focus-visible:outline-2 focus-visible:outline-offset-2',
        disabled
          ? 'cursor-not-allowed border! border-gray-200 bg-gray-100/50'
          : 'group cursor-pointer hover:-translate-y-1 hover:scale-[1.02] hover:bg-primary-9 hover:text-white hover:shadow-[-5px_10px_20px_color-mix(in_srgb,var(--color-primary-9)_14%,transparent)]',
        { 'bg-primary-9 text-white!': active },
        className
      )}
      role="button"
      data-testid={testId}
      aria-disabled={disabled}
      tabIndex={disabled ? -1 : 0}
      onClick={disabled ? undefined : () => onClick(value)}
      onKeyDown={
        disabled
          ? undefined
          : (event) => {
              if (event.target !== event.currentTarget) return;
              if (event.key !== 'Enter' && event.key !== ' ') return;
              // Space would scroll the page as well.
              event.preventDefault();
              onClick(value);
            }
      }
    >
      <CardTitle
        className={cn(
          'text-primary-9 text-2xl font-bold group-hover:text-white',
          {
            'text-primary-9/50': disabled,
          },
          { 'text-white!': active }
        )}
      >
        {group && (
          <div className="text-neutral-3 mb-1 gap-0 text-base font-light group-hover:text-white">
            {group}
          </div>
        )}
        {/*
          Superseded is marked by weight and never by opacity — that is what keeps it reading as
          "older" rather than "unavailable". Disabled already fades this same title
          (`text-primary-9/50`) and greys the card, so putting both in one channel made legacy
          cards look broken. Kept in separate channels the two compose, and weight holds through
          hover and selection. The type dropdown and the Data nav apply the same rule.
        */}
        <span className={cn({ 'font-normal': legacy })}>{title}</span>
      </CardTitle>
      {!disabled && (
        <div
          className={cn(
            'text-neutral-3 group-hover:text-primary-9 flex items-center justify-center gap-1 self-end text-sm',
            'rounded-full px-4 py-1 group-hover:bg-white group-hover:shadow-sm',
            { 'bg-primary-9! group-hover:border-primary-9/40 border text-white!': active }
          )}
        >
          <span>Start</span>
          <ArrowOpenRight />
        </div>
      )}
    </Card>
  );
}
