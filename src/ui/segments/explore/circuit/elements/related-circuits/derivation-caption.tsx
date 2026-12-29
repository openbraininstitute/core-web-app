import { type TViewVariant, ViewVariant } from '@/constants';
import { cn } from '@/utils/css-class';

import type { ReactNode } from 'react';

type Props = {
  children: ReactNode;
  variant: TViewVariant;
};

export function DerivationCaption({ children, variant }: Props) {
  return (
    <p
      className={cn(
        'text-sm font-semibold tracking-wide uppercase',
        variant === ViewVariant.Default ? 'text-primary-2' : 'text-neutral-4'
      )}
    >
      {children}
    </p>
  );
}
