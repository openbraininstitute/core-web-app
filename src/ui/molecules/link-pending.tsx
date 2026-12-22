'use client';

import { useLinkStatus } from 'next/link';

/** Marks its parent `<Link>` while the navigation it started is still loading (`has-[[data-pending]]:` on the link). */
export function LinkPending() {
  const { pending } = useLinkStatus();
  return pending ? <span data-pending hidden /> : null;
}
