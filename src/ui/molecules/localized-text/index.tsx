'use client';

import { useHydrated } from '@/ui/hooks/use-hydrated';

import type { ComponentProps } from 'react';

interface ILocalizedTextProps extends ComponentProps<'span'> {
  children: string;
}

/**
 * Text that depends on the reader's language or time zone. The server writes it its own way, and
 * the browser writes it again.
 */
export function LocalizedText(props: ILocalizedTextProps) {
  const isHydrated = useHydrated();
  return <span key={isHydrated ? 'browser' : 'server'} suppressHydrationWarning {...props} />;
}
