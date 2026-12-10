'use client';

import { useQuery } from '@apollo/client/react';

import { ProjectBalanceDocument } from '@/api/workspace-manager/gql/graphql';
import { Skeleton } from '@/ui/molecules/skeleton';

import type { StudentSeat } from '@/ui/segments/project/seat-recoverability';

/** A student project's credits. Null when accounting did not answer: shown as unknown. */
export function useStudentBalance(projectUuid: string, skip: boolean) {
  const { data, loading } = useQuery(ProjectBalanceDocument, {
    variables: { projectUuid },
    skip,
    errorPolicy: 'all',
  });
  const balance = data?.project?.balance?.balance;
  return { loading, balance: balance == null ? null : Number(balance) };
}

export function RemainingCredit({ enrolment }: { enrolment: StudentSeat }) {
  const hasSeat = !!enrolment.seatUuid && !enrolment.isDropped;
  const { balance, loading } = useStudentBalance(enrolment.projectUuid, !hasSeat);

  if (!hasSeat) return <span className="text-gray-500">-</span>;
  if (loading) return <Skeleton className="h-4 w-16" />;
  if (balance === null) return <span className="text-gray-500">Unknown</span>;

  return <span>{balance}</span>;
}
