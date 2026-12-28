import { cn } from '@/utils/css-class';

import type { ComponentProps } from 'react';

const LINE = 'pointer-events-none absolute border-(--branch-line,var(--color-gray-200))';

/**
 * A tree's `<li>` with the line to its parent. The list sets `--branch-row`, `--branch-gap` and `--branch-indent`,
 * and can set `--branch-end` (the space between the line and the item) and `--branch-curve`.
 */
export function TreeBranch({ className, children, ...props }: ComponentProps<'li'>) {
  return (
    <li
      className={cn(
        'relative',
        'last:*:data-trunk:bottom-auto last:*:data-trunk:h-[calc(var(--branch-gap)+var(--branch-row)/2-0.75rem+1px)]',
        className
      )}
      {...props}
    >
      <span
        aria-hidden
        data-trunk
        className={cn(
          LINE,
          'top-[calc(-1*var(--branch-gap)-1px)] bottom-0 left-[calc(-1*var(--branch-indent))] border-l'
        )}
      />
      <span
        aria-hidden
        className={cn(
          LINE,
          'top-[calc(var(--branch-row)/2-0.75rem)] left-[calc(-1*var(--branch-indent))] h-3 w-[calc(var(--branch-indent)-var(--branch-end,0.25rem))] rounded-bl-(--branch-curve,var(--radius-xl)) border-b border-l'
        )}
      />
      {children}
    </li>
  );
}
