'use client';

import {
  CheckCircleFilled,
  CheckOutlined,
  CloseCircleFilled,
  CloseOutlined,
  LoadingOutlined,
} from '@ant-design/icons';
import { useQuery } from '@tanstack/react-query';
import { delay, find, unionBy } from 'es-toolkit/compat';
import { useCallback, useEffect, useRef, useState } from 'react';

import { errorMessage, isProblem } from '@/api/workspace-manager/errors';
import {
  bootstrapWorkspace,
  resumeWorkspaceBootstrap,
  watchWorkspaceBootstrap,
} from '@/api/workspace-manager/queries/viewer';
import { checkVirtualLabName } from '@/api/workspace-manager/queries/virtual-lab';
import { ErrorCode } from '@/api/workspace-manager/types/schema';
import { Button } from '@/ui/molecules/button';
import { Input } from '@/ui/molecules/input';
import {
  WorkspaceBootstrap,
  WorkspaceBootstrapStep,
  WorkspaceBootstrapStepStatus,
} from '@/ui/segments/app-setup/helpers';
import { workspaceManagerKeys } from '@/ui/use-query-keys/workspace-manager';
import { cn } from '@/utils/css-class';
import { log } from '@/utils/logger';
import { HydrateWrapper } from '@/wrappers/hydrate-wrapper';

import type { TBootstrapStreamStep } from '@/api/workspace-manager/queries/viewer';
import type { TBootstrapWorkspaceBody } from '@/api/workspace-manager/types/schema';
import type { Props as TWorkspaceCustomization } from '@/ui/segments/app-setup/workspace-customization';
import type { TWorkspaceIdentitySchema } from '@/ui/segments/app-setup/workspace-identity';

type Props = {
  accountPayload: TWorkspaceIdentitySchema | undefined;
  move: (v: TWorkspaceCustomization) => void;
};

type TStepView = Pick<TBootstrapStreamStep, 'step' | 'status' | 'message' | 'progress'> &
  Partial<Pick<TBootstrapStreamStep, 'errorCode' | 'data'>>;

const LAB_NAME_TAKEN = ErrorCode.VirtualLabNameTaken;
const REOPEN_MS = 1000;

/** The step a refused start or resume shows: a retryable lab name, or an account error. */
function refusedStep(error: unknown): TStepView {
  const [identity, lab] = WorkspaceBootstrap;
  const step = isProblem(error, LAB_NAME_TAKEN)
    ? { step: lab.step, status: WorkspaceBootstrapStepStatus.Retryable, errorCode: LAB_NAME_TAKEN }
    : { step: identity.step, status: WorkspaceBootstrapStepStatus.Error };
  return { ...step, message: errorMessage(error), progress: 0 };
}

function useDebouncedValue(value: string, delayMs = 400) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

function RetryRenameInput({
  onConfirm,
  originalName,
}: {
  onConfirm: (newName: string) => void;
  originalName: string;
}) {
  const [value, setValue] = useState('');
  const debouncedName = useDebouncedValue(value.trim());
  const enabled = debouncedName.length >= 2;

  const { data: free, isLoading } = useQuery({
    queryKey: workspaceManagerKeys.labNameAvailable(debouncedName),
    queryFn: () => checkVirtualLabName({ name: debouncedName }),
    enabled,
  });

  const available = enabled && free === true;
  const taken = enabled && free === false;
  const canSubmit = available && !isLoading;

  return (
    <div className="mt-3 w-full flex flex-col gap-2">
      <div className="flex w-full items-center gap-2">
        <div className="relative w-full">
          <Input
            type="text"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className={cn(
              'border-neutral-1 h-auto rounded-full bg-white shadow-sm',
              'placeholder:text-sm placeholder:font-light disabled:font-black disabled:opacity-70',
              'focus-visible:text-primary-8! font-black! focus-visible:font-bold! text-primary-8!',
              'h-10 gap-1.5 py-3 px-4 rounded-full focus-within:border-none text-lg!',
              taken && 'border-error',
              available && 'border-secondary-2'
            )}
            aria-label="New virtual lab name"
          />
          {!value && (
            <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-sm font-light text-neutral-400 line-through">
              {originalName}
            </span>
          )}
          <div className="pointer-events-none absolute inset-y-0 right-2 flex items-center">
            {isLoading && <LoadingOutlined className="text-primary-8 size-4 animate-spin" />}
            {!isLoading && available && <CheckCircleFilled className="text-secondary-2 size-4" />}
            {!isLoading && taken && <CloseCircleFilled className="text-error size-4" />}
          </div>
        </div>
        <Button
          type="button"
          rounded
          size="md"
          variant="outline"
          disabled={!canSubmit}
          onClick={() => onConfirm(value.trim())}
          className={cn('transition-colors cursor-pointer', {
            'bg-neutral-100 text-neutral-400 pointer-events-none': !canSubmit,
          })}
        >
          Confirm
        </Button>
      </div>
    </div>
  );
}

function StepIcon({
  done,
  failed,
  retryable,
  inProgress,
}: {
  done: boolean;
  failed: boolean;
  retryable: boolean;
  inProgress: boolean;
}) {
  return (
    <div
      className={cn(
        'border-neutral-2 mt-1 flex size-5 shrink-0 items-center justify-center rounded-full border bg-neutral-50 transition-all duration-300',
        {
          'bg-secondary-2 border-secondary-2': done,
          'bg-error border-error': failed,
          'border-amber-500 bg-amber-500': retryable,
          'border-primary-8 bg-primary-8': inProgress,
        }
      )}
    >
      {done && <CheckOutlined className="size-3 text-white" />}
      {failed && <CloseOutlined className="size-3 text-white" />}
      {retryable && <CloseOutlined className="size-3 text-white" />}
      {inProgress && <LoadingOutlined className="size-3 animate-spin text-white" />}
    </div>
  );
}

function StepLabel({
  message,
  done,
  failed,
  retryable,
}: {
  message: string;
  done: boolean;
  failed: boolean;
  retryable: boolean;
}) {
  return (
    <span
      className={cn('text-primary-8 text-lg font-light transition-colors duration-300', {
        'text-secondary-2 font-bold': done,
        'text-error font-bold': failed,
        'text-amber-600 font-bold': retryable,
      })}
    >
      {message}
    </span>
  );
}

export function WorkspaceProvision({ accountPayload, move }: Props) {
  const [runId, setRunId] = useState<string | null>(null);
  const [steps, setSteps] = useState<TStepView[]>([]);
  const [isResuming, setIsResuming] = useState(false);

  const showStep = useCallback((next: TStepView) => {
    setSteps((prev) => unionBy([next], prev, 'step'));
  }, []);

  useEffect(() => {
    if (!runId) return;
    const abort = new AbortController();
    (async () => {
      let finished = false;
      while (!finished && !abort.signal.aborted) {
        try {
          for await (const item of watchWorkspaceBootstrap({ runId, signal: abort.signal })) {
            if (item.event === 'step') showStep(item.data);
            else finished = true;
          }
        } catch (error) {
          if (abort.signal.aborted) return;
          log('error', 'Bootstrap stream error:', error);
          showStep(refusedStep(error));
          return;
        }
        if (!finished) await new Promise((r) => setTimeout(r, REOPEN_MS));
      }
    })();
    return () => abort.abort('unmounted');
  }, [runId, showStep]);

  const moved = useRef(false);
  useEffect(() => {
    const project = find(steps, { step: WorkspaceBootstrapStep.Project });
    const data = project?.data;
    const ready =
      project?.status === WorkspaceBootstrapStepStatus.Completed ||
      project?.status === WorkspaceBootstrapStepStatus.Passed;
    if (!ready || moved.current || !data?.virtualLabUuid || !data.projectUuid) return;
    moved.current = true;
    delay(
      () =>
        move({
          virtualLabId: data.virtualLabUuid ?? '',
          virtualLabName: data.virtualLabName ?? '',
          projectId: data.projectUuid ?? '',
          projectName: data.projectName ?? '',
        }),
      2000
    );
  }, [steps, move]);

  const start = useCallback(
    async (virtualLabName?: string) => {
      const body: TBootstrapWorkspaceBody = accountPayload
        ? {
            profile: {
              firstName: accountPayload.first_name,
              lastName: accountPayload.last_name,
              email: accountPayload.email,
              country: accountPayload.country,
            },
            entity: accountPayload.entity,
            virtualLabName: virtualLabName ?? accountPayload.name,
          }
        : {};
      try {
        setRunId((await bootstrapWorkspace({ body })).runId);
      } catch (error) {
        showStep(refusedStep(error));
      }
    },
    [accountPayload, showStep]
  );

  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    start();
  }, [start]);

  const progress = Math.max(
    0,
    ...steps
      .filter(
        (s) =>
          s.status === WorkspaceBootstrapStepStatus.Completed ||
          s.status === WorkspaceBootstrapStepStatus.Passed
      )
      .map((s) => s.progress)
  );
  const retryTarget = steps.find(
    (s) => s.status === WorkspaceBootstrapStepStatus.Retryable && s.errorCode === LAB_NAME_TAKEN
  );

  const handleRetryWithNewName = useCallback(
    async (newName: string) => {
      if (!accountPayload || !retryTarget) return;
      setIsResuming(true);
      showStep({
        ...retryTarget,
        status: WorkspaceBootstrapStepStatus.InProgress,
        message: '',
        errorCode: null,
      });
      if (runId) {
        try {
          await resumeWorkspaceBootstrap({ runId, body: { virtualLabName: newName } });
        } catch (error) {
          showStep(refusedStep(error));
        }
      } else {
        await start(newName);
      }
      setIsResuming(false);
    },
    [accountPayload, retryTarget, runId, showStep, start]
  );

  return (
    <HydrateWrapper>
      <div className="flex w-full max-w-max flex-col items-center justify-center gap-y-2">
        <svg className="h-64 w-64 -rotate-90 transform xl:h-72 xl:w-72" viewBox="0 0 128 128">
          <title>progress</title>
          <circle cx="64" cy="64" r="56" stroke="#e5e7eb" strokeWidth="4" fill="none" />
          <circle
            cx="64"
            cy="64"
            r="56"
            stroke="#003a8c"
            strokeWidth="8"
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${2 * Math.PI * 56}`}
            strokeDashoffset={`${2 * Math.PI * 56 * (1 - progress / 100)}`}
            className="transition-all duration-300 ease-out"
          />
        </svg>

        <div className="flex flex-col items-center justify-start">
          <p className="text-primary-8 mb-2 text-lg font-light">We are creating for you</p>
          <div className="space-y-3">
            {WorkspaceBootstrap.map(({ step, message }) => {
              const cs = find(steps, { step });
              const done =
                cs?.status === WorkspaceBootstrapStepStatus.Completed ||
                cs?.status === WorkspaceBootstrapStepStatus.Passed;
              const failed = cs?.status === WorkspaceBootstrapStepStatus.Error;
              const retryable = cs?.status === WorkspaceBootstrapStepStatus.Retryable;
              const inProgress = cs?.status === WorkspaceBootstrapStepStatus.InProgress;
              const isRetryTarget = retryTarget?.step === step;

              return (
                <div key={step} className="flex items-start gap-3">
                  <StepIcon
                    done={done}
                    failed={failed}
                    retryable={retryable}
                    inProgress={inProgress}
                  />
                  <div className="flex flex-col">
                    <StepLabel
                      message={message}
                      done={done}
                      failed={failed}
                      retryable={retryable}
                    />
                    {(failed || (retryable && !isRetryTarget)) && cs?.message && (
                      <span className="text-error text-sm">{cs.message}</span>
                    )}
                    {isRetryTarget && (
                      <span className="text-amber-600 text-sm max-w-80">
                        The name <strong>&quot;{accountPayload?.name}&quot;</strong> is already
                        taken. Please choose a different name for your Virtual Lab.
                      </span>
                    )}
                    {isRetryTarget && !isResuming && (
                      <RetryRenameInput
                        onConfirm={handleRetryWithNewName}
                        originalName={accountPayload?.name ?? ''}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </HydrateWrapper>
  );
}
