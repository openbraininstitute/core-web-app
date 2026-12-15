'use client';

import { Empty } from 'antd';

import { type TViewVariant, ViewVariant } from '@/constants';
import { cn } from '@/utils/css-class';

import type { ReactNode } from 'react';

type TEmptyInlineProps = {
  message: string;
  detail?: ReactNode;
  variant?: TViewVariant;
  className?: string;
};

/** A small inbox with a message, for a list or section with nothing to show */
export function EmptyInline({
  message,
  detail,
  variant = ViewVariant.Light,
  className,
}: TEmptyInlineProps) {
  return (
    <Empty
      data-testid="empty-inline"
      image={Empty.PRESENTED_IMAGE_SIMPLE}
      className={className}
      description={
        <span
          className={cn(
            'flex flex-col items-center gap-2 text-center',
            variant === ViewVariant.Default ? 'text-white/70' : 'text-neutral-4'
          )}
        >
          <span>{message}</span>
          {detail && <span className="max-w-2xl text-sm">{detail}</span>}
        </span>
      }
    />
  );
}
