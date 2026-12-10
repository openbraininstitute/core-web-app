'use client';

import { useMutation } from '@apollo/client/react';
import { useState } from 'react';

import { unwrapPayload } from '@/api/workspace-manager/errors';
import { DropSeatsDocument } from '@/api/workspace-manager/gql/graphql';
import { Button } from '@/ui/molecules/button';
import { Modal } from '@/ui/molecules/modal';
import { evictCourseLists } from '@/ui/segments/project/course-assign-seats-modal';
import { SeatRecoverability } from '@/ui/segments/project/seat-recoverability';

import type { CourseRules, StudentSeat } from '@/ui/segments/project/seat-recoverability';

interface DropSeatButtonProps {
  course: CourseRules;
  courseId: string;
  virtualLabId: string;
  enrolment: StudentSeat & { contactEmail: string };
}

export function DropSeatButton({ course, courseId, virtualLabId, enrolment }: DropSeatButtonProps) {
  const [showConfirm, setShowConfirm] = useState(false);
  const [failed, setFailed] = useState(false);

  const hasNoSeat = !enrolment.seatUuid;
  const isDisabled = hasNoSeat || enrolment.isDropped;

  const [dropSeats, { loading: isPending }] = useMutation(DropSeatsDocument, {
    update: (cache) => evictCourseLists(cache, courseId, virtualLabId),
  });

  const drop = async () => {
    if (!enrolment.seatUuid) return;
    setFailed(false);
    let dropped = false;
    try {
      const { data } = await dropSeats({
        variables: { input: { courseUuid: courseId, seatUuids: [enrolment.seatUuid] } },
      });
      // PROCESSING: the drop is under way on the server; only FAILED is a failure.
      dropped = unwrapPayload(data?.dropSeats).seats[0]?.state !== 'FAILED';
    } catch {
      dropped = false;
    }
    if (dropped) setShowConfirm(false);
    else setFailed(true);
  };

  const close = () => {
    setFailed(false);
    setShowConfirm(false);
  };

  return (
    <>
      <Button
        variant="destructive"
        size="sm"
        onClick={() => setShowConfirm(true)}
        disabled={isPending || isDisabled}
        className={isPending || isDisabled ? 'bg-gray-300' : ''}
      >
        {isPending ? 'Dropping...' : 'Drop'}
      </Button>

      <Modal
        open={showConfirm}
        onClose={() => {
          if (!isPending) close();
        }}
        title="Drop seat"
        size="sm"
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={close} disabled={isPending}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={drop}
              disabled={isPending}
              className={isPending ? 'bg-gray-300' : ''}
            >
              {isPending ? 'Dropping...' : 'Drop'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <p>
            Are you sure you want to drop the seat for <strong>{enrolment.contactEmail}</strong>?
            This action cannot be undone.
          </p>

          {/* Recoverability Status */}
          <div className="rounded-lg bg-gray-50 p-4">
            <p className="mb-2 text-sm font-semibold text-gray-700">Seat Recoverable:</p>
            <SeatRecoverability course={course} enrolment={enrolment} />
          </div>

          {failed && <p className="text-sm text-red-600">Couldn't drop seat. Please try again.</p>}
        </div>
      </Modal>
    </>
  );
}
