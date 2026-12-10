'use client';

import { useQuery } from '@tanstack/react-query';
import { useParams } from 'next/navigation';

import { getProjectBalance } from '@/api/workspace-manager/queries/project';
import { Skeleton } from '@/ui/molecules/skeleton';
import { workspaceManagerKeys } from '@/ui/use-query-keys/workspace-manager';

import type { TEnrolment } from '@/api/workspace-manager/types/schema';

export function RemainingCredit({ enrolment }: { enrolment: TEnrolment }) {
  const params = useParams();
  const context = { virtualLabId: params.virtualLabId as string, projectId: enrolment.projectUuid };
  const hasSeat = !!enrolment.seatUuid && !enrolment.isDropped;

  const {
    data: balance,
    isPending,
    isError,
  } = useQuery({
    queryKey: workspaceManagerKeys.projectBalance(context),
    queryFn: () => getProjectBalance({ context }),
    select: (res) => Number(res.balance),
    enabled: hasSeat,
  });

  if (!hasSeat) return <span className="text-gray-500">-</span>;
  if (isPending) return <Skeleton className="h-4 w-16" />;
  if (isError) return <span className="text-gray-500">Unknown</span>;

  return <span>{balance}</span>;
}
