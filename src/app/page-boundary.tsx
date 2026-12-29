/**
 * @file Decides if a page shows its frame right away, or stays empty until it is ready.
 *
 * The frame is the toolbar and the outline of the page. A project page shows it first, so you see
 * something at once, and the data comes after. The other pages often send you somewhere else or
 * need data first, so they stay empty until they know what to show.
 *
 * The root layout uses it once, around every page.
 *
 * @example
 * <PageBoundary>{children}</PageBoundary>
 */

'use client';

import { usePathname } from 'next/navigation';
import { type ReactNode, Suspense, useState } from 'react';

import { config } from '@/config';
import { isProjectPath } from '@/utils/path';

/** Pages outside a project may redirect or wait at their top; a project's page sends its frame first. */
export function PageBoundary({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [startsInProject] = useState(() => isProjectPath(pathname, config.ROOT_ROUTE));

  return startsInProject ? children : <Suspense fallback={null}>{children}</Suspense>;
}
