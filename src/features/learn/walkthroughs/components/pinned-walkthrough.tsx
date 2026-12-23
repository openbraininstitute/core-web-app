'use client';

import { useAtomValue } from 'jotai';
import dynamic from 'next/dynamic';

import { WALKTHROUGHS } from '@/features/learn/walkthroughs/content';
import { pinnedWalkthroughAtom } from '@/features/learn/walkthroughs/pinned';

const PinnedPanel = dynamic(() => import('@/features/learn/walkthroughs/components/pinned-panel'), {
  ssr: false,
});

export function PinnedWalkthrough() {
  const pinned = useAtomValue(pinnedWalkthroughAtom);
  const walkthrough = WALKTHROUGHS.find((w) => w.id === pinned?.id);
  if (!pinned || !walkthrough) return null;
  return <PinnedPanel pinned={pinned} walkthrough={walkthrough} />;
}
