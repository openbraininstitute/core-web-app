'use client';

import { useApolloClient, useMutation } from '@apollo/client/react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { errorMessage, unwrapPayload } from '@/api/workspace-manager/errors';
import {
  ActivateEnrolmentDocument,
  ClaimEnrolmentDocument,
  ClaimedEnrolmentCourseDocument,
} from '@/api/workspace-manager/gql/graphql';
import { evictMembershipLists } from '@/components/activate-enrolments';
import { ErrorComponent } from '@/components/GenericErrorFallback';
import { useConfig } from '@/config';
import { Button } from '@/ui/molecules/button';

interface ClaimError {
  message: string;
  display: string;
}

interface ClaimSuccessData {
  virtual_lab_id: string;
  project_id: string;
  course_name?: string;
  start_date?: string;
}

export default function CourseEnrolmentPage() {
  const config = useConfig();
  const router = useRouter();
  const searchParams = useSearchParams();
  const enrolmentId = searchParams.get('enrolment_id');
  const [error, setError] = useState<ClaimError | null>(null);
  const [success, setSuccess] = useState<ClaimSuccessData | null>(null);
  const [loading, setLoading] = useState(true);

  const client = useApolloClient();
  const [claimEnrolment] = useMutation(ClaimEnrolmentDocument, { update: evictMembershipLists });
  const [activateEnrolment] = useMutation(ActivateEnrolmentDocument, {
    update: evictMembershipLists,
  });
  const claimed = useRef(false);

  useEffect(() => {
    if (claimed.current) return;
    claimed.current = true;

    // A refused claim carries the server's own words (dropped, already claimed, ended).
    const fail = (err: unknown) => {
      const message = errorMessage(err);
      setError({ message, display: message });
      setLoading(false);
    };

    const claim = async () => {
      if (!enrolmentId) {
        setError({
          message: 'Missing enrolment ID',
          display: 'Invalid link. Please check your enrolment link.',
        });
        setLoading(false);
        return;
      }

      try {
        const { data: claim } = await claimEnrolment({
          variables: { input: { enrolmentUuid: enrolmentId } },
        });
        const { enrolment } = unwrapPayload(claim?.claimEnrolment);
        if (!enrolment) {
          fail(new Error('No enrolment'));
          return;
        }

        // The claim added the caller to the course lab, so its course is readable now.
        const { data } = await client.query({
          query: ClaimedEnrolmentCourseDocument,
          variables: { projectUuid: enrolment.projectUuid },
          fetchPolicy: 'network-only',
          errorPolicy: 'all',
        });
        const lab = data?.project?.virtualLab;

        // Check if course has started
        const courseStartDate = lab?.course?.startDate ? new Date(lab.course.startDate) : null;
        const now = new Date();
        const courseHasStarted = courseStartDate && now >= courseStartDate;

        if (courseHasStarted && lab) {
          // Course already started - activate then redirect to project
          try {
            const { data: activated } = await activateEnrolment({
              variables: { input: { courseUuid: enrolment.courseUuid } },
            });
            unwrapPayload(activated?.activateEnrolment);
          } catch (_) {
            // Activation failure is non-blocking; user is redirected regardless.
          }
          router.push(`${config.ROOT_ROUTE}/${lab.uuid}/${enrolment.projectUuid}`);
        } else {
          // Course hasn't started yet - show success message
          setSuccess({
            virtual_lab_id: lab?.uuid ?? '',
            project_id: enrolment.projectUuid,
            course_name: lab?.name || 'Course',
            start_date: lab?.course?.startDate,
          });
          setLoading(false);
        }
      } catch (err) {
        fail(err);
      }
    };

    claim();
  }, [enrolmentId, config.ROOT_ROUTE, router, client, claimEnrolment, activateEnrolment]);

  if (loading) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <div className="text-center">
          <p className="text-lg text-primary-9">Claiming enrolment...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <div className="mx-auto w-full max-w-md text-center">
          <ErrorComponent
            error={new Error(error.display)}
            customError={error.display}
            showButtons={false}
          />
          <div className="mt-6">
            <Button
              onClick={() => {
                router.push(`${config.ROOT_ROUTE}/sync`);
              }}
            >
              Go to home
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (success) {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <div className="mx-auto w-full max-w-md text-center">
          <div className="mb-6 flex justify-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
              <svg
                className="h-8 w-8 text-green-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <title>Enrolment confirmed</title>
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M5 13l4 4L19 7"
                />
              </svg>
            </div>
          </div>
          <h2 className="mb-2 text-2xl font-bold text-primary-9">Enrolment confirmed!</h2>
          <p className="mb-6 text-gray-600">
            You've been enrolled to <span className="font-semibold">{success.course_name}</span>
          </p>
          {success.start_date && (
            <p className="mb-6 text-sm text-gray-500">
              Course starts on{' '}
              <span className="font-semibold">
                {new Date(success.start_date).toLocaleDateString()}
              </span>
            </p>
          )}
          <Button
            onClick={() => {
              router.push(`${config.ROOT_ROUTE}/sync`);
            }}
          >
            Go to home
          </Button>
        </div>
      </div>
    );
  }

  return null;
}
