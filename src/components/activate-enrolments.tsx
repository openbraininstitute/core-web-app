'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import { activateEnrolment } from '@/api/workspace-manager/queries/course';
import { getVirtualLab } from '@/api/workspace-manager/queries/virtual-lab';
import { useWorkspace } from '@/ui/hooks/use-workspace';
import { workspaceManagerKeys } from '@/ui/use-query-keys/workspace-manager';

export function ActivateEnrolmentsOnLoad() {
  const queryClient = useQueryClient();
  const { virtualLabId } = useWorkspace();
  const called = useRef(false);

  const { data: virtualLab } = useQuery({
    queryKey: workspaceManagerKeys.labDetail(virtualLabId),
    queryFn: () => getVirtualLab({ virtualLabId }),
    enabled: !!virtualLabId,
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: Number.POSITIVE_INFINITY,
  });

  const courseId = virtualLab?.course?.uuid;

  useEffect(() => {
    if (!courseId || called.current) return;
    called.current = true;

    activateEnrolment({ courseId })
      .then(() => queryClient.invalidateQueries({ queryKey: workspaceManagerKeys.me() }))
      .catch(() => {
        // biome-ignore lint/suspicious/noConsole: intentional error logging
        console.error('Failed to activate enrolment');
      });
  }, [courseId, queryClient]);

  return null;
}
