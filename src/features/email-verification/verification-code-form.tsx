'use client';
import { LoadingOutlined } from '@ant-design/icons';
import { RiMailSendLine } from '@remixicon/react';
import { Statistic } from 'antd';
import { useMemo, useState } from 'react';

import { PayloadError, unwrapPayload } from '@/api/workspace-manager/errors';
import {
  ConfirmEmailVerificationDocument,
  EmailVerificationStateDocument,
  EmailVerificationStatus,
  RequestEmailVerificationCodeDocument,
} from '@/api/workspace-manager/gql/graphql';
import { useWorkspaceMutation, useWorkspaceQuery } from '@/api/workspace-manager/hooks';
import { VerificationCode as OTPCodeVerification } from '@/components/VirtualLab/create-entity-flows/common/otp-code';
import { Button } from '@/ui/molecules/button';
import { cn } from '@/utils/css-class';
import { log } from '@/utils/logger';

import { POLL_INTERVAL } from './constants';

const { Timer } = Statistic;

type VerificationCodeFormProps = {
  email: string;
  virtualLabId: string;
  onVerificationComplete?: () => void;
  classname?: string;
};

export function VerificationCodeForm({
  email,
  virtualLabId,
  onVerificationComplete,
  classname,
}: VerificationCodeFormProps) {
  const [otpKey, setOtpKey] = useState(0);
  const [code, setCode] = useState<string | null>(null);
  const [verified, setVerified] = useState(false);
  const [isNotMatch, setIsNotMatch] = useState(false);
  const [currentTime] = useState(() => Date.now());

  const { data: state, refetch } = useWorkspaceQuery(EmailVerificationStateDocument, {
    variables: { virtualLabUuid: virtualLabId, email },
    pollInterval: POLL_INTERVAL,
  });
  const [requestCode, { loading: pendingGeneration }] = useWorkspaceMutation(
    RequestEmailVerificationCodeDocument
  );
  const [confirmCode, { loading: pendingSubmit }] = useWorkspaceMutation(
    ConfirmEmailVerificationDocument,
    {
      update(cache, { data }) {
        if (data?.confirmEmailVerification.status !== EmailVerificationStatus.Verified) return;
        const id = cache.identify({ __typename: 'VirtualLab', uuid: virtualLabId });
        cache.evict({ id, fieldName: 'referenceEmail' });
        cache.evict({ id, fieldName: 'referenceEmailVerifiedAt' });
        cache.gc();
      },
    }
  );

  const generateNewCode = async () => {
    try {
      const { data } = await requestCode({
        variables: { input: { virtualLabUuid: virtualLabId, email } },
      });
      unwrapPayload(data?.requestEmailVerificationCode);
      setCode(null);
      setOtpKey((key) => key + 1);
    } catch (error) {
      log('error', 'Failed to request a verification code', error);
    }
    refetch(); // after both paths; no `finally` (React Compiler)
  };

  const onSubmitCode = async (nextCode: string) => {
    try {
      const { data } = await confirmCode({
        variables: { input: { virtualLabUuid: virtualLabId, email, code: nextCode } },
      });
      unwrapPayload(data?.confirmEmailVerification);
      setVerified(true);
      onVerificationComplete?.();
    } catch (error) {
      setIsNotMatch(error instanceof PayloadError && error.has('EMAIL_CODE_INVALID'));
      refetch();
    }
  };

  const verifyStatus = state?.emailVerificationState.verify;
  const initiateStatus = state?.emailVerificationState.request;
  const vStatus = verifyStatus?.status;
  const iStatus = initiateStatus?.status;
  const isVerifyLocked = vStatus === EmailVerificationStatus.Locked;
  const verifyLockDeadline = useMemo(
    () => currentTime + (verifyStatus?.remainingSeconds ?? 0) * 1000,
    [currentTime, verifyStatus?.remainingSeconds]
  );
  const isVerified = verified || vStatus === EmailVerificationStatus.Verified;
  const isCodeExpired = vStatus === EmailVerificationStatus.Expired && !isVerified;
  const canSubmitCode = vStatus === EmailVerificationStatus.CodeSent && !isVerifyLocked;
  const isGenerationLocked = iStatus === EmailVerificationStatus.Locked;
  const generationLockDeadline = useMemo(
    () => currentTime + (initiateStatus?.remainingSeconds ?? 0) * 1000,
    [currentTime, initiateStatus?.remainingSeconds]
  );

  const handleComplete = (nextCode: string) => {
    setCode(nextCode);
    if (canSubmitCode) onSubmitCode(nextCode);
  };

  return (
    <div
      id="verification-code-form"
      data-testid="verification-code-form"
      className={cn(
        'flex flex-col gap-8 items-center justify-center mx-auto relative rounded-md p-10',
        classname
      )}
    >
      <div className="flex flex-col items-center justify-center text-primary-9">
        <h4 className="font-semibold text-2xl">Enter Verification Code</h4>
        <p className="text-lg">
          We sent a 6-digit code to <strong className="text-primary-9">{email}</strong>
        </p>
      </div>

      <div className="flex flex-col gap-2.5">
        <form id="verification-otp-code" className="flex items-center justify-center">
          <OTPCodeVerification
            key={otpKey}
            cls={{
              container: cn('bg-white'),
              slot: cn('bg-white h-18 w-13 font-bold text-primary-8', {
                'bg-destructive/90 text-white border-none': isNotMatch && code?.length === 6,
              }),
              caret: 'text-primary-9 [&_#caret]:bg-primary-8!',
            }}
            disabled={isVerifyLocked || isCodeExpired}
            onChange={(value) => {
              if (isNotMatch) setIsNotMatch(false);
              setCode(value);
            }}
            onComplete={handleComplete}
          />
        </form>

        {isNotMatch && (
          <p className="text-center text-destructive text-sm">
            Incorrect code. {verifyStatus?.remainingAttempts ?? 0} attempt(s) remaining.
          </p>
        )}

        {isVerifyLocked && (
          <div className="flex flex-col items-center justify-center text-primary-9">
            <div className="flex flex-col gap-1 items-center justify-center">
              <p>Too many incorrect attempts.</p>
              <p>Please wait before trying again.</p>
            </div>
            <Timer
              className="text-primary-9!"
              type="countdown"
              value={verifyLockDeadline}
              valueStyle={{ color: '#003a8c' }}
              onFinish={() => refetch()}
            />
          </div>
        )}

        {isCodeExpired && !isGenerationLocked && (
          <div className="flex flex-col items-center justify-center text-primary-9 gap-2">
            <p>Your code has expired. Please request a new one.</p>
            <Button
              rounded
              type="button"
              onClick={() => generateNewCode()}
              variant="outline"
              size="lg"
              className="border-gray-200 w-82"
              disabled={pendingGeneration}
            >
              {pendingGeneration ? (
                <LoadingOutlined />
              ) : (
                <RiMailSendLine className="text-primary-8" />
              )}
              <span className="text-primary-8">Send new verification email</span>
            </Button>
          </div>
        )}

        {canSubmitCode && (
          <Button
            rounded
            type="button"
            onClick={() => {
              if (code?.length === 6) onSubmitCode(code);
            }}
            variant="outline"
            size="lg"
            className="border-gray-200 w-82 mx-auto"
            disabled={code?.trim()?.length !== 6 || pendingSubmit}
          >
            {pendingSubmit && <LoadingOutlined />}
            <span className="text-primary-8">Verify code</span>
          </Button>
        )}

        {isGenerationLocked && (
          <div className="flex flex-col items-center justify-center text-primary-9">
            <p>Too many code requests. Please wait before requesting again.</p>
            <Timer
              className="text-primary-9!"
              type="countdown"
              value={generationLockDeadline}
              valueStyle={{ color: 'primary-9' }}
              onFinish={() => refetch()}
            />
          </div>
        )}
      </div>

      {canSubmitCode && !isGenerationLocked && (
        <div className="flex flex-col items-center justify-center gap-2.5 text-primary-9">
          Didn't receive the code?
          <Button
            rounded
            onClick={() => generateNewCode()}
            variant="ghost"
            size="sm"
            className="w-max underline disabled:pointer-events-none disabled:cursor-not-allowed"
            disabled={pendingGeneration}
          >
            {pendingGeneration ? (
              <LoadingOutlined />
            ) : (
              <span className="text-primary-8">Resend Code</span>
            )}
          </Button>
        </div>
      )}
    </div>
  );
}
