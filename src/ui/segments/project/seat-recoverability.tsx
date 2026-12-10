'use client';

import { RECOVERABLE_SEAT_MAX_SPEND } from '@/constants';
import { Skeleton } from '@/ui/molecules/skeleton';
import { useStudentBalance } from '@/ui/segments/project/remaining-credit';

export type CourseRules = { lastDropDate: string; creditsPerSeat: number };

/** One student's enrolment with what the seat rules need (`previouslyDropped` is the seat's). */
export type StudentSeat = {
  projectUuid: string;
  seatUuid: string | null;
  isDropped: boolean;
  previouslyDropped: boolean;
};

interface SeatRecoverabilityProps {
  course: CourseRules;
  enrolment: StudentSeat;
}

export function SeatRecoverability({ course, enrolment }: SeatRecoverabilityProps) {
  const hasSeat = !!enrolment.seatUuid;
  const isPeriod1Ended = hasSeat && new Date() > new Date(course.lastDropDate);
  const hasBeenDroppedBefore = hasSeat && enrolment.previouslyDropped;
  const shouldFetchBalance =
    hasSeat && !isPeriod1Ended && !hasBeenDroppedBefore && !enrolment.isDropped;

  const { balance, loading: isPending } = useStudentBalance(
    enrolment.projectUuid,
    !shouldFetchBalance
  );

  // Early returns can happen after hooks
  if (!hasSeat || enrolment.isDropped) {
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

  if (balance === null) {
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
