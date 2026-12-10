'use client';

import { useQuery } from '@tanstack/react-query';
import { useParams } from 'next/navigation';

import { getProjectBalance } from '@/api/workspace-manager/queries/project';
import { RECOVERABLE_SEAT_MAX_SPEND } from '@/constants';
import { Skeleton } from '@/ui/molecules/skeleton';
import { workspaceManagerKeys } from '@/ui/use-query-keys/workspace-manager';

import type { TCourse, TEnrolment } from '@/api/workspace-manager/types/schema';

/** An enrolment with whether its seat was vacated before. */
export type TCourseEnrolment = TEnrolment & { previouslyDropped: boolean };

interface SeatRecoverabilityProps {
  course: TCourse;
  enrolment: TCourseEnrolment;
}

export function SeatRecoverability({ course, enrolment }: SeatRecoverabilityProps) {
  const params = useParams();
  const context = { virtualLabId: params.virtualLabId as string, projectId: enrolment.projectUuid };

  // Calculate conditions at the top level (before any conditional returns)
  const isPeriod1Ended = (() => {
    if (!enrolment.seatUuid) return false;
    const now = new Date();
    const period1EndDate = new Date(course.lastDropDate);
    return now > period1EndDate;
  })();

  const hasBeenDroppedBefore = !!enrolment.seatUuid && enrolment.previouslyDropped;
  const shouldFetchBalance =
    !!enrolment.seatUuid && !isPeriod1Ended && !hasBeenDroppedBefore && !enrolment.isDropped;

  // Hook called unconditionally at top level
  const {
    data: balance,
    isPending,
    isError,
  } = useQuery({
    queryKey: workspaceManagerKeys.projectBalance(context),
    queryFn: () => getProjectBalance({ context }),
    select: (res) => Number(res.balance),
    enabled: shouldFetchBalance,
  });

  // Early returns can happen after hooks
  if (!enrolment.seatUuid || enrolment.isDropped) {
    return <span className="text-gray-500">-</span>;
  }

  if (isPeriod1Ended) {
    return (
      <div className="flex items-center gap-2">
        <span className="font-semibold text-red-800">No</span>
        <span className="text-xs text-gray-600">(Period 1 has ended)</span>
      </div>
    );
  }

  if (hasBeenDroppedBefore) {
    return (
      <div className="flex items-center gap-2">
        <span className="font-semibold text-red-800">No</span>
        <span className="text-xs text-gray-600">(Seat has been vacated before)</span>
      </div>
    );
  }

  if (isPending) {
    return <Skeleton className="h-4 w-24" />;
  }

  if (isError) {
    return <span className="text-gray-500">Unknown</span>;
  }

  const spent = course.creditsPerSeat - balance;

  if (spent > RECOVERABLE_SEAT_MAX_SPEND) {
    return (
      <div className="flex items-center gap-2">
        <span className="font-semibold text-red-800">No</span>
        <span className="text-xs text-gray-600">
          {`(Project has spent ${spent} credits, the limit is ${RECOVERABLE_SEAT_MAX_SPEND})`}
        </span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <span className="font-semibold text-green-800">Yes</span>
    </div>
  );
}
