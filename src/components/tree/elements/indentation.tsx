import { memo } from 'react';

import { cn } from '@/utils/css-class';

export const VerticalIndentationLine = memo(
  ({
    left,
    top,
    height,
    lineStyle,
  }: {
    left: number;
    top: number;
    height: string | number;
    lineStyle: string;
  }) => (
    <div
      className={cn('absolute border-l', lineStyle)}
      style={{
        left: `${left}px`,
        top,
        height,
      }}
    />
  )
);
VerticalIndentationLine.displayName = 'VerticalIndentationLine';

export const HorizontalIndentationLine = memo(
  ({
    left,
    top,
    width,
    lineStyle,
  }: {
    left: number;
    top: number;
    width: string | number;
    lineStyle: string;
  }) => (
    <div
      className={cn('absolute border-t', lineStyle)}
      style={{
        left: `${left}px`,
        top: `${top}px`,
        width,
      }}
    />
  )
);

HorizontalIndentationLine.displayName = 'HorizontalIndentationLine';
