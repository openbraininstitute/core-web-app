import { idempotencyHeaders, workspaceManagerApi } from '@/api/workspace-manager/utils';

import type {
  TAssignSeatsBody,
  TDropSeatsBody,
  TEnrolment,
  TEnrolmentPage,
  TEnrolmentWithCourse,
  TSeatAssignment,
  TSeatDrop,
  TSeatPage,
} from '@/api/workspace-manager/types/schema';

/** List the students of the course, newest first. Lab admins only. */
export async function getEnrolments({
  courseId,
  offset,
  limit,
}: {
  courseId: string;
  offset?: number;
  limit?: number;
}) {
  const api = await workspaceManagerApi();
  return api.get<TEnrolmentPage>(`/course/${courseId}/enrolment`, {
    queryParams: { offset, limit },
  });
}

/** Activate the caller's claimed enrolment once the course has started. */
export async function activateEnrolment({ courseId }: { courseId: string }) {
  const api = await workspaceManagerApi();
  return api.post<TEnrolment>(`/course/${courseId}/enrolment:activate`);
}

/** List the seats of the course in creation order. Lab admins only. */
export async function getSeats({
  courseId,
  offset,
  limit,
}: {
  courseId: string;
  offset?: number;
  limit?: number;
}) {
  const api = await workspaceManagerApi();
  return api.get<TSeatPage>(`/course/${courseId}/seat`, { queryParams: { offset, limit } });
}

/** Give seats to students by email. */
export async function assignSeats({
  courseId,
  body,
  idempotencyKey,
}: {
  courseId: string;
  body: TAssignSeatsBody;
  idempotencyKey: string;
}) {
  const api = await workspaceManagerApi();
  return api.post<TSeatAssignment[]>(`/course/${courseId}/seat:assign`, {
    headers: { ...idempotencyHeaders(idempotencyKey), 'content-type': 'application/json' },
    body,
  });
}

/** Drop students and take their seats back. */
export async function dropSeats({ courseId, body }: { courseId: string; body: TDropSeatsBody }) {
  const api = await workspaceManagerApi();
  return api.post<TSeatDrop[]>(`/course/${courseId}/seat:drop`, {
    headers: { 'content-type': 'application/json' },
    body,
  });
}

/** Claim the enrolment from an emailed link. The student joins when the course starts. */
export async function claimEnrolment({ enrolmentId }: { enrolmentId: string }) {
  const api = await workspaceManagerApi();
  return api.post<TEnrolmentWithCourse>(`/enrolment/${enrolmentId}:claim`);
}
