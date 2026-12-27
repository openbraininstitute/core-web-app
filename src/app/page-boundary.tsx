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
