import { queryOptions, useQuery, useQueryClient } from '@tanstack/react-query';
import { saveAs } from 'file-saver';
import { useEffect, useState } from 'react';

import { useAppNotification } from '@/components/notification';
import { keyBuilderLearn } from '@/ui/use-query-keys/learn';
import { logError } from '@/utils/logger';

import type { TWalkthrough } from '@/features/learn/walkthroughs/types';

const loadPdf = () => import('@/features/learn/walkthroughs/pdf');

const pdfQuery = (walkthrough: TWalkthrough) =>
  queryOptions({
    queryKey: keyBuilderLearn.walkthroughPdf(walkthrough.id),
    queryFn: async () => (await loadPdf()).makeWalkthroughPdf(walkthrough),
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
  });

/** The walkthrough's PDF, built once in the browser and kept in the query cache: a URL to show it while `wanted`, and `download` to save it from any view. */
export function useWalkthroughPdf(walkthrough: TWalkthrough, wanted: boolean) {
  const queryClient = useQueryClient();
  const notification = useAppNotification();
  const { data: pdf, isError } = useQuery({ ...pdfQuery(walkthrough), enabled: wanted });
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
  const [saving, setSaving] = useState(false);
  const download = () => {
    setSaving(true);
    queryClient
      .fetchQuery(pdfQuery(walkthrough))
      .then((pdf) => saveAs(pdf, `${walkthrough.id}.pdf`))
      .catch((error: unknown) => {
        logError('The walkthrough PDF could not be made:', error);
        notification.error({
          message: 'The PDF could not be made',
          description: error instanceof Error ? error.message : undefined,
        });
      })
      .finally(() => setSaving(false));
  };
  return { url, failed: isError, download, saving };
}
