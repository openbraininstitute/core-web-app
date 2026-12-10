'use client';

import { ProjectBalanceDocument } from '@/api/workspace-manager/gql/graphql';
import { useWorkspaceQuery } from '@/api/workspace-manager/hooks';
import { Skeleton } from '@/ui/molecules/skeleton';

import type { TStudentSeat } from '@/ui/segments/project/seat-recoverability';

export function useStudentBalance(projectUuid: string, skip: boolean) {
  const { data, loading } = useWorkspaceQuery(ProjectBalanceDocument, {
    variables: { projectUuid },
    skip,
    errorPolicy: 'all',
  });
  const balance = data?.project?.balance?.balance;
  return { loading, balance: balance == null ? null : Number(balance) };
}

export function RemainingCredit({ enrolment }: { enrolment: TStudentSeat }) {
  const hasSeat = !!enrolment.seatUuid && !enrolment.isDropped;
  const { balance, loading } = useStudentBalance(enrolment.projectUuid, !hasSeat);

  if (!hasSeat) return <span className="text-gray-500">-</span>;
  if (loading) return <Skeleton className="h-4 w-16" />;
  if (balance === null) return <span className="text-gray-500">Unknown</span>;

  return <span>{balance}</span>;
}
