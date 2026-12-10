'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { redirect, useParams } from 'next/navigation';
import { useState } from 'react';

import { getEnrolments, getSeats } from '@/api/workspace-manager/queries/course';
import { getVirtualLab } from '@/api/workspace-manager/queries/virtual-lab';
import { allPages } from '@/api/workspace-manager/utils';
import { useWorkspaceMembership } from '@/hooks/use-user-membership';
import { Button } from '@/ui/molecules/button';
import { Skeleton } from '@/ui/molecules/skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/ui/molecules/tooltip';
import { AssignSeatsModal } from '@/ui/segments/project/course-assign-seats-modal';
import { DropSeatButton } from '@/ui/segments/project/drop-seat-button';
import { RemainingCredit } from '@/ui/segments/project/remaining-credit';
import { SeatRecoverability } from '@/ui/segments/project/seat-recoverability';
import { workspaceManagerKeys } from '@/ui/use-query-keys/workspace-manager';

type SortField = 'email' | 'student_id' | 'status' | 'activated' | 'dropped' | 'created' | 'seat';
type SortOrder = 'asc' | 'desc';

function SortableHeader({
  field,
  label,
  sortField,
  sortOrder,
  onSort,
}: {
  field: SortField;
  label: string;
  sortField: SortField;
  sortOrder: SortOrder;
  onSort: (field: SortField) => void;
}) {
  const isActive = sortField === field;

  return (
    <th
      className="cursor-pointer select-none px-4 py-3 text-left text-sm font-semibold transition-colors hover:bg-gray-100"
      tabIndex={0}
      onClick={() => onSort(field)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSort(field);
        }
      }}
    >
      <div className="inline-flex items-center gap-2">
        <span className={isActive ? 'text-gray-900' : 'text-gray-700'}>{label}</span>
        <svg
          className={`size-4 transition-transform ${isActive ? (sortOrder === 'asc' ? 'text-primary-9' : 'rotate-180 text-primary-9') : 'text-gray-400'}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <title>
            {isActive
              ? sortOrder === 'asc'
                ? 'Sort ascending'
                : 'Sort descending'
              : 'Sortable column'}
          </title>
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M7 16V4m0 0L3 8m4-4l4 4"
          />
        </svg>
      </div>
    </th>
  );
}

export default function CoursePage() {
  const params = useParams();
  const virtualLabId = params.virtualLabId as string;
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [sortField, setSortField] = useState<SortField>('email');
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
  const queryClient = useQueryClient();

  const membership = useWorkspaceMembership({ virtualLabId });
  const { isVirtualLabAdmin } = membership;

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('asc');
    }
  };

  // Fetch virtual lab to get course ID
  const labQuery = useQuery({
    queryKey: workspaceManagerKeys.labDetail(virtualLabId),
    queryFn: () => getVirtualLab({ virtualLabId }),
    enabled: !!virtualLabId,
  });

  const courseId = labQuery.data?.course?.uuid ?? '';

  const handleCourseDataChange = () => {
    queryClient.invalidateQueries({ queryKey: workspaceManagerKeys.course(courseId) });
  };

  // Fetch seats and enrolments using the course ID
  const seatsQuery = useQuery({
    queryKey: workspaceManagerKeys.courseSeats(courseId),
    queryFn: () => allPages((page) => getSeats({ courseId, ...page })),
    enabled: !!courseId,
  });

  const enrolmentsQuery = useQuery({
    queryKey: workspaceManagerKeys.courseEnrolments(courseId),
    queryFn: () => allPages((page) => getEnrolments({ courseId, ...page })),
    enabled: !!courseId,
  });

  if (!membership.isLoading && !isVirtualLabAdmin) {
    redirect('/app/virtual-lab/forbidden');
  }

  if (labQuery.isPending) {
    return (
      <div className="p-6">
        <Skeleton className="mb-4 h-10" />
        <Skeleton className="mb-4 h-10" />
        <Skeleton className="mb-4 h-10" />
        <Skeleton className="h-10" />
      </div>
    );
  }

  if (labQuery.isError) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-bold text-red-600">Error loading virtual lab</h2>
          <p className="mt-2 text-gray-600">Failed to fetch lab details</p>
        </div>
      </div>
    );
  }

  if (!courseId) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-bold text-primary-9">No course</h2>
          <p className="mt-2 text-gray-600">This virtual lab does not have a course associated</p>
        </div>
      </div>
    );
  }

  if (seatsQuery.isPending || enrolmentsQuery.isPending) {
    return (
      <div className="p-6">
        <Skeleton className="mb-4 h-10" />
        <Skeleton className="mb-4 h-10" />
        <Skeleton className="mb-4 h-10" />
        <Skeleton className="h-10" />
      </div>
    );
  }

  if (seatsQuery.isError || enrolmentsQuery.isError) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-bold text-red-600">Error loading course data</h2>
          <p className="mt-2 text-gray-600">Failed to fetch seats or enrolments</p>
        </div>
      </div>
    );
  }

  const seats = seatsQuery.data?.items ?? [];
  const previouslyDropped = new Map(seats.map((seat) => [seat.uuid, seat.previouslyDropped]));
  let enrolments = (enrolmentsQuery.data?.items ?? []).map((enrolment) => ({
    ...enrolment,
    previouslyDropped: !!enrolment.seatUuid && !!previouslyDropped.get(enrolment.seatUuid),
  }));
  const course = labQuery.data?.course;

  // Sort enrolments
  enrolments = [...enrolments].sort((a, b) => {
    let aVal: string | number | Date;
    let bVal: string | number | Date;

    switch (sortField) {
      case 'email':
        aVal = a.contactEmail;
        bVal = b.contactEmail;
        break;
      case 'student_id':
        aVal = a.studentId;
        bVal = b.studentId;
        break;
      case 'status':
        aVal = a.claimedBy ? 'claimed' : 'unclaimed';
        bVal = b.claimedBy ? 'claimed' : 'unclaimed';
        break;
      case 'activated':
        aVal = a.activatedAt ? new Date(a.activatedAt) : new Date(0);
        bVal = b.activatedAt ? new Date(b.activatedAt) : new Date(0);
        break;
      case 'dropped':
        aVal = a.isDropped ? 1 : 0;
        bVal = b.isDropped ? 1 : 0;
        break;
      case 'created':
        aVal = new Date(a.createdAt);
        bVal = new Date(b.createdAt);
        break;
      case 'seat':
        aVal = a.seatUuid ? 1 : 0;
        bVal = b.seatUuid ? 1 : 0;
        break;
      default:
        aVal = '';
        bVal = '';
    }

    if (aVal < bVal) return sortOrder === 'asc' ? -1 : 1;
    if (aVal > bVal) return sortOrder === 'asc' ? 1 : -1;
    return 0;
  });

  return (
    <div className="p-6">
      <h1 className="mb-8 text-2xl font-bold text-primary-9">Course management</h1>

      {/* Course Info Section */}
      {course && (
        <div className="mb-8 rounded-lg border border-gray-200 bg-gray-50 p-6">
          <div className="mb-4 flex items-center gap-3">
            <h2 className="text-lg font-semibold text-primary-9">{labQuery.data?.name}</h2>
            {(() => {
              const now = new Date();
              const endDate = new Date(course.endDate);
              const startDate = new Date(course.startDate);
              const isPast = now > endDate;
              const isActive = now >= startDate && now <= endDate;

              return (
                <span
                  className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                    isPast
                      ? 'bg-red-100 text-red-800'
                      : isActive
                        ? 'bg-green-100 text-green-800'
                        : 'bg-blue-100 text-blue-800'
                  }`}
                >
                  {isPast ? 'Course ended' : isActive ? 'Course active' : 'Course upcoming'}
                </span>
              );
            })()}
          </div>
          <div className="grid grid-cols-3 gap-6">
            <div>
              <p className="text-sm font-medium text-gray-600">Start date</p>
              <p className="mt-1 text-base text-gray-900">
                {new Date(course.startDate).toLocaleDateString()}
              </p>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <p className="text-sm font-medium text-gray-600">Period 1 end date</p>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-gray-300 text-xs font-semibold text-gray-500 hover:text-gray-700">
                      i
                    </div>
                  </TooltipTrigger>
                  <TooltipContent side="right">
                    <div className="space-y-2">
                      <p className="font-semibold">Period 1 deadline</p>
                      <ul className="list-inside space-y-1">
                        <li>• New assignments are only possible before Period 1 ends.</li>
                        <li>
                          • Vacated seats can be reassigned only if:
                          <div className="pl-4">
                            <div>– The seat has never been vacated before</div>
                            <div>– The student had spent fewer than 50 credits</div>
                            <div>– Period 1 has not ended</div>
                          </div>
                        </li>
                      </ul>
                    </div>
                  </TooltipContent>
                </Tooltip>
              </div>
              <p className="mt-1 text-base text-gray-900">
                {new Date(course.lastDropDate).toLocaleDateString()}
              </p>
              {(() => {
                const now = new Date();
                const period1EndDate = new Date(course.lastDropDate);
                const isPeriod1Past = now > period1EndDate;

                return (
                  <span
                    className={`mt-2 inline-flex rounded-full px-2 py-1 text-xs font-semibold ${
                      isPeriod1Past ? 'bg-orange-100 text-orange-800' : 'bg-blue-100 text-blue-800'
                    }`}
                  >
                    {isPeriod1Past ? 'Ended' : 'Active'}
                  </span>
                );
              })()}
            </div>
            <div>
              <p className="text-sm font-medium text-gray-600">End date</p>
              <p className="mt-1 text-base text-gray-900">
                {new Date(course.endDate).toLocaleDateString()}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Seats Section */}
      <div className="mb-8">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-semibold text-primary-8">Seats</h2>
          {(() => {
            const availableSeats = seats.filter((seat) => !seat.enrolmentUuid).length;
            const hasAvailableSeats = availableSeats > 0;
            const isPeriod1Ended = course ? new Date() > new Date(course.lastDropDate) : false;
            const isButtonDisabled = !hasAvailableSeats || isPeriod1Ended;
            const button = (
              <Button
                onClick={() => setIsModalOpen(true)}
                disabled={isButtonDisabled}
                className={isButtonDisabled ? 'bg-gray-300 text-gray-500 hover:bg-gray-300' : ''}
              >
                Assign seats
              </Button>
            );
            if (isPeriod1Ended && course) {
              const period1Date = new Date(course.lastDropDate).toLocaleDateString();
              return (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span>{button}</span>
                  </TooltipTrigger>
                  <TooltipContent>
                    Seats can only be assigned before the end of Period 1 ({period1Date})
                  </TooltipContent>
                </Tooltip>
              );
            }
            return button;
          })()}
        </div>
        {(() => {
          const assignedSeats = seats.filter((seat) => seat.enrolmentUuid).length;
          const totalSeats = seats.length;
          return (
            <div className="text-3xl font-bold text-primary-9">
              {assignedSeats}/{totalSeats}
            </div>
          );
        })()}
      </div>

      {/* Enrolments Section */}
      <div>
        <h2 className="mb-4 text-xl font-semibold text-primary-8">
          Enrolments ({enrolments.length})
        </h2>
        {enrolments.length === 0 ? (
          <p className="text-gray-600">No enrolments available</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-gray-200">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <SortableHeader
                    field="email"
                    label="Student email"
                    sortField={sortField}
                    sortOrder={sortOrder}
                    onSort={handleSort}
                  />
                  <SortableHeader
                    field="student_id"
                    label="Student ID"
                    sortField={sortField}
                    sortOrder={sortOrder}
                    onSort={handleSort}
                  />
                  <SortableHeader
                    field="status"
                    label="Status"
                    sortField={sortField}
                    sortOrder={sortOrder}
                    onSort={handleSort}
                  />
                  <SortableHeader
                    field="activated"
                    label="Activated"
                    sortField={sortField}
                    sortOrder={sortOrder}
                    onSort={handleSort}
                  />
                  <SortableHeader
                    field="dropped"
                    label="Dropped"
                    sortField={sortField}
                    sortOrder={sortOrder}
                    onSort={handleSort}
                  />
                  <SortableHeader
                    field="created"
                    label="Created"
                    sortField={sortField}
                    sortOrder={sortOrder}
                    onSort={handleSort}
                  />
                  <SortableHeader
                    field="seat"
                    label="Occupies seat"
                    sortField={sortField}
                    sortOrder={sortOrder}
                    onSort={handleSort}
                  />
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">
                    Remaining credit
                  </th>
                  <th className="px-4 py-3 text-left text-sm font-semibold text-gray-700">
                    Seat recoverable (reason)
                  </th>
                  <th className="w-32 px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {enrolments.map((enrolment) => (
                  <tr key={enrolment.uuid} className="border-t border-gray-200">
                    <td className="px-4 py-3 text-sm text-gray-900">{enrolment.contactEmail}</td>
                    <td className="px-4 py-3 text-sm text-gray-600">{enrolment.studentId}</td>
                    <td className="px-4 py-3 text-sm">
                      <span
                        className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${
                          enrolment.claimedBy
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-yellow-100 text-yellow-800'
                        }`}
                      >
                        {enrolment.claimedBy ? 'Claimed' : 'Unclaimed'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {enrolment.activatedAt
                        ? new Date(enrolment.activatedAt).toLocaleDateString()
                        : '-'}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      <span
                        className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${
                          enrolment.isDropped
                            ? 'bg-red-100 text-red-800'
                            : 'bg-green-100 text-green-800'
                        }`}
                      >
                        {enrolment.isDropped ? 'Yes' : 'No'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      {new Date(enrolment.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      <span
                        className={`inline-flex rounded-full px-2 py-1 text-xs font-semibold ${
                          enrolment.seatUuid
                            ? 'bg-green-100 text-green-800'
                            : 'bg-gray-100 text-gray-800'
                        }`}
                      >
                        {enrolment.seatUuid ? 'Yes' : 'No'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">
                      <RemainingCredit enrolment={enrolment} />
                    </td>
                    <td className="px-4 py-3 text-sm">
                      {course && <SeatRecoverability course={course} enrolment={enrolment} />}
                    </td>
                    <td className="w-32 px-4 py-3 text-sm">
                      {course && (
                        <DropSeatButton
                          course={course}
                          courseId={courseId}
                          enrolment={enrolment}
                          onSuccess={handleCourseDataChange}
                        />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <AssignSeatsModal
        open={isModalOpen}
        courseId={courseId}
        enrolments={enrolments}
        onClose={() => setIsModalOpen(false)}
        onSuccess={handleCourseDataChange}
      />
    </div>
  );
}
