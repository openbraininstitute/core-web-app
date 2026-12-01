'use client';

import { CheckOutlined, CloseOutlined, LoadingOutlined } from '@ant-design/icons';
import { isNil } from 'es-toolkit/compat';
import { match } from 'ts-pattern';

import { MutationStatusDict } from '@/ui/segments/contribute/shared/types';
import { cn } from '@/utils/css-class';
import { HydrateWrapper } from '@/wrappers/hydrate-wrapper';

import type { IProgressStep } from '@/ui/segments/contribute/shared/types';

interface ISubmitEntityProgressProps {
  steps: Array<IProgressStep>;
  notice?: string | null;
}

interface IProgressCircleProps {
  progress: number;
}

function ProgressCircle({ progress }: IProgressCircleProps) {
  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progress / 100);

  return (
    <div className="relative">
      <svg
        className="h-64 w-64 -rotate-90 transform xl:h-72 xl:w-72"
        viewBox="0 0 128 128"
        aria-hidden="true"
      >
        {/* background circle */}
        <circle cx="64" cy="64" r={radius} stroke="#e5e7eb" strokeWidth="4" fill="none" />
        {/* progress circle */}
        <circle
          cx="64"
          cy="64"
          r={radius}
          stroke="#003a8c"
          strokeWidth="8"
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          className="transition-all duration-300 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-primary-8 text-3xl font-bold select-none xl:text-4xl">
          {Math.round(progress)}%
        </span>
      </div>
    </div>
  );
}

interface IStepStatusIconProps {
  status?: IProgressStep['status'];
}

function StepStatusIcon({ status }: IStepStatusIconProps) {
  if (isNil(status)) {
    return <div className="bg-primary-8 ml-1 size-3 rounded-full!" />;
  }

  switch (status) {
    case 'pending':
      return <LoadingOutlined className="text-primary-6 animate-spin text-lg" />;
    case 'success':
      return <CheckOutlined className="text-lg text-teal-600" />;
    case 'error':
      return <CloseOutlined className="text-error text-lg" />;
    default:
      return <div className="bg-primary-8 ml-1 size-3 rounded-full!" />;
  }
}

interface IStepItemProps {
  step: IProgressStep;
}

function StepItem({ step }: IStepItemProps) {
  return (
    <div className="flex items-center gap-2">
      <StepStatusIcon status={step.status} />
      <span
        className={cn('select-none', {
          'text-primary-6': step.status === 'pending',
          'font-bold text-teal-600': step.status === 'success',
          'text-error': step.status === 'error',
        })}
      >
        {step.label || 'Processing...'}
      </span>
      {step.status === MutationStatusDict.Pending && step.progress && (
        <span className="text-neutral-4 text-sm font-normal select-none">
          {step.progress.detail}
        </span>
      )}
    </div>
  );
}

function stepShare(step: IProgressStep): number {
  return match(step.status)
    .with(MutationStatusDict.Success, () => 1)
    .with(MutationStatusDict.Pending, () => step.progress?.fraction ?? 0)
    .otherwise(() => 0);
}

export function SubmitEntityProgress({ steps, notice }: ISubmitEntityProgressProps) {
  const done = steps.reduce((sum, step) => sum + stepShare(step), 0);
  const progress = (done / steps.length) * 100;

  return (
    <HydrateWrapper>
      <div className="flex w-full max-w-max flex-col items-center justify-center space-y-6">
        <ProgressCircle progress={progress} />
        <div className="text-primary-8 flex flex-col items-center gap-3 text-center">
          <div className="flex flex-col items-start gap-2 text-base font-medium">
            {steps.map((step) => (
              <StepItem key={step.key} step={step} />
            ))}
          </div>
          {notice && (
            <p className="text-primary-9 max-w-md text-sm" data-testid="submit-progress-notice">
              {notice}
            </p>
          )}
        </div>
      </div>
    </HydrateWrapper>
  );
}
