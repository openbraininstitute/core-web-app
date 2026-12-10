'use client';

import { LoadingOutlined } from '@ant-design/icons';
import { RiMailSendLine } from '@remixicon/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Statistic } from 'antd';
import { useCallback, useMemo, useState } from 'react';

import { isProblem } from '@/api/workspace-manager/errors';
import {
  confirmEmailVerification,
  getEmailVerification,
  sendEmailVerificationCode,
} from '@/api/workspace-manager/queries/virtual-lab';
import { EmailVerificationStatus, ErrorCode } from '@/api/workspace-manager/types/schema';
import { VerificationCode as OTPCodeVerification } from '@/components/VirtualLab/create-entity-flows/common/otp-code';
import { Button } from '@/ui/molecules/button';
import { workspaceManagerKeys } from '@/ui/use-query-keys/workspace-manager';
import { cn } from '@/utils/css-class';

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
  const queryClient = useQueryClient();
  const [otpKey, setOtpKey] = useState(0);
  const [code, setCode] = useState<string | null>(null);
  const [verified, setVerified] = useState(false);
  const [currentTime] = useState(() => Date.now());

  const stateKey = workspaceManagerKeys.labEmailVerification(virtualLabId, { email });
  const refreshState = () => queryClient.invalidateQueries({ queryKey: stateKey });
  const { data: state } = useQuery({
    queryKey: stateKey,
    queryFn: () => getEmailVerification({ virtualLabId, email }),
    refetchInterval: POLL_INTERVAL,
  });

  const { mutate: generateNewCode, isPending: pendingGeneration } = useMutation({
    mutationFn: () => sendEmailVerificationCode({ virtualLabId, body: { email } }),
    onSuccess: () => {
      setCode(null);
      setOtpKey((key) => key + 1);
    },
    onSettled: refreshState,
  });

  const {
    mutate: onSubmitCode,
    isPending: pendingSubmit,
    error: confirmError,
    reset: resetSubmit,
  } = useMutation({
    mutationFn: (nextCode: string) =>
      confirmEmailVerification({ virtualLabId, body: { email, code: nextCode } }),
    onSuccess: () => {
      setVerified(true);
      onVerificationComplete?.();
    },
    onSettled: (data) => {
      if (data?.status !== EmailVerificationStatus.Verified) refreshState();
      queryClient.invalidateQueries({ queryKey: workspaceManagerKeys.labDetail(virtualLabId) });
    },
  });

  const verifyStatus = state?.verify;
  const initiateStatus = state?.request;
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
  const isNotMatch = isProblem(confirmError, ErrorCode.EmailCodeInvalid);

  const handleComplete = useCallback(
    (nextCode: string) => {
      setCode(nextCode);
      if (canSubmitCode) {
        onSubmitCode(nextCode);
      }
    },
    [canSubmitCode, onSubmitCode]
  );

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
              if (confirmError) resetSubmit();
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
              onFinish={refreshState}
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
              onFinish={refreshState}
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
