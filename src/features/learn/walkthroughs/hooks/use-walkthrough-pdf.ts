import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { keyBuilderLearn } from '@/ui/use-query-keys/learn';

import type { TWalkthrough } from '@/features/learn/walkthroughs/types';

const loadPdf = () => import('@/features/learn/walkthroughs/pdf');

/** The walkthrough's PDF as a URL, built once in the browser and kept in the query cache. */
export function useWalkthroughPdf(walkthrough: TWalkthrough, wanted: boolean) {
  const { data: pdf, isError } = useQuery({
    queryKey: keyBuilderLearn.walkthroughPdf(walkthrough.id),
    queryFn: async () => (await loadPdf()).makeWalkthroughPdf(walkthrough),
    enabled: wanted,
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
  });
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!pdf || !wanted) return;
    const made = URL.createObjectURL(pdf);
    setUrl(made);
    return () => {
      setUrl(null);
      URL.revokeObjectURL(made);
    };
  }, [pdf, wanted]);
  return { url, failed: isError };
}
