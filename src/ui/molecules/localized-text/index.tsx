/**
 * @file Text that is not the same for everyone, like a date or a big number.
 *
 * The same number is "1,234" for one user and "1 234" for another. The server does not know which
 * one you use. So the server writes its own version, and the browser writes it again the way you
 * read it. React does not complain that the two are different.
 *
 * @example
 * <LocalizedText>{`${total.toLocaleString()} results`}</LocalizedText>
 */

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
