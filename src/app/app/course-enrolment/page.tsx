'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { errorMessage } from '@/api/workspace-manager/errors';
import { activateEnrolment, claimEnrolment } from '@/api/workspace-manager/queries/course';
import { ErrorComponent } from '@/components/GenericErrorFallback';
import { useConfig } from '@/config';
import { Button } from '@/ui/molecules/button';
import { workspaceManagerKeys } from '@/ui/use-query-keys/workspace-manager';

interface ClaimError {
  message: string;
  display: string;
}

type TClaimSuccess = {
  courseName: string;
  startDate?: string;
};

export default function CourseEnrolmentPage() {
  const config = useConfig();
  const router = useRouter();
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const enrolmentId = searchParams.get('enrolment_id');
  const [error, setError] = useState<ClaimError | null>(null);
  const [success, setSuccess] = useState<TClaimSuccess | null>(null);
  const [loading, setLoading] = useState(true);

  const claimed = useRef(false);

  useEffect(() => {
    if (claimed.current) return;
    claimed.current = true;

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
        const enrolment = await claimEnrolment({ enrolmentId });
        const { course } = enrolment;

        if (course && new Date(course.startDate) <= new Date()) {
          await activateEnrolment({ courseId: course.uuid }).catch(() => undefined);
          await queryClient.invalidateQueries({ queryKey: workspaceManagerKeys.me() });
          router.push(`${config.ROOT_ROUTE}/${course.virtualLabUuid}/${enrolment.projectUuid}`);
        } else {
          setSuccess({
            courseName: course?.virtualLabName ?? 'Course',
            startDate: course?.startDate,
          });
          setLoading(false);
        }
      } catch (err) {
        const display = errorMessage(err, 'Failed to claim enrolment');
        setError({ message: display, display });
        setLoading(false);
      }
    };

    claim();
  }, [enrolmentId, config.ROOT_ROUTE, router, queryClient]);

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
            You've been enrolled to <span className="font-semibold">{success.courseName}</span>
          </p>
          {success.startDate && (
            <p className="mb-6 text-sm text-gray-500">
              Course starts on{' '}
              <span className="font-semibold">
                {new Date(success.startDate).toLocaleDateString()}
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
