import { useRef, useState } from 'react';

import { shareLink, type TShared } from '@/features/learn/helpers';

/** Shares `what` on `run`, and a short note while its link sits copied. */
export function useShare(what: TShared) {
  const [note, setNote] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const run = async () => {
    const done = await shareLink(what);
    if (done === 'copied') {
      setNote('Link copied');
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setNote(null), 1600);
    }
  };
  return { note, run };
}
