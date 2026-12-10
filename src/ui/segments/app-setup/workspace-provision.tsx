'use client';

import {
  CheckCircleFilled,
  CheckOutlined,
  CloseCircleFilled,
  CloseOutlined,
  LoadingOutlined,
} from '@ant-design/icons';
import { useMutation, useQuery } from '@apollo/client/react';
import { delay, find } from 'es-toolkit/compat';
import { useCallback, useEffect, useRef, useState } from 'react';

import { errorMessage, PayloadError, unwrapPayload } from '@/api/workspace-manager/errors';
import { getFragmentData } from '@/api/workspace-manager/gql';
import {
  BootstrapRunFieldsFragmentDoc,
  WorkspaceSetupBootstrapDocument,
  WorkspaceSetupBootstrapRunDocument,
  WorkspaceSetupLabNameAvailableDocument,
  WorkspaceSetupResumeBootstrapDocument,
} from '@/api/workspace-manager/gql/graphql';
import { Button } from '@/ui/molecules/button';
import { Input } from '@/ui/molecules/input';
import {
  WorkspaceBootstrap,
  WorkspaceBootstrapStep,
  WorkspaceBootstrapStepStatus,
} from '@/ui/segments/app-setup/helpers';
import { cn } from '@/utils/css-class';
import { HydrateWrapper } from '@/wrappers/hydrate-wrapper';

import type {
  BootstrapRunFieldsFragment,
  BootstrapRunStatus,
  BootstrapWorkspaceInput,
  WorkspaceSetupBootstrapMutation,
} from '@/api/workspace-manager/gql/graphql';
import type {
  TWorkspaceBootstrapStep,
  TWorkspaceBootstrapStepStatus,
} from '@/ui/segments/app-setup/helpers';
import type { Props as TWorkspaceCustomization } from '@/ui/segments/app-setup/workspace-customization';
import type { TWorkspaceIdentitySchema } from '@/ui/segments/app-setup/workspace-identity';

type Props = {
  /** The identity form, for a first lab. Without it the server only adds the missing project. */
  accountPayload: TWorkspaceIdentitySchema | undefined;
  move: (v: TWorkspaceCustomization) => void;
};

type CompletedStep = {
  status: TWorkspaceBootstrapStepStatus;
  step: TWorkspaceBootstrapStep;
  message: string;
  progress: number;
  errorCode?: string | null;
  data?: BootstrapRunFieldsFragment['steps'][number]['data'];
};

type Payload = WorkspaceSetupBootstrapMutation['bootstrapWorkspace'] | null | undefined;

/** The run as the circle shows it. `runId` is null when the server refused to start one. */
type BootstrapView = {
  runId: string | null;
  status: BootstrapRunStatus | null;
  steps: CompletedStep[];
};

const LAB_NAME_TAKEN = 'VIRTUAL_LAB_NAME_TAKEN';
const POLL_MS = 1000;
/** No change comes from the server in these: polling stops (WAITING waits for a new name). */
const SETTLED: ReadonlySet<BootstrapRunStatus> = new Set(['COMPLETED', 'FAILED', 'WAITING']);

function toView(run: BootstrapRunFieldsFragment): BootstrapView {
  return { runId: run.runId, status: run.status, steps: run.steps };
}

/** A start or resume the server refused, shown on the step it is about. */
export function refusedView(error: unknown, runId: string | null): BootstrapView {
  const nameTaken = error instanceof PayloadError && error.has(LAB_NAME_TAKEN);
  const [identity, lab] = WorkspaceBootstrap;
  const step = nameTaken
    ? { step: lab.step, status: WorkspaceBootstrapStepStatus.Retryable, errorCode: LAB_NAME_TAKEN }
    : { step: identity.step, status: WorkspaceBootstrapStepStatus.Error };
  return {
    runId,
    status: null,
    steps: [{ ...step, message: errorMessage(error), progress: 0 }],
  };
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

  const { data, loading: isLoading } = useQuery(WorkspaceSetupLabNameAvailableDocument, {
    variables: { name: debouncedName },
    skip: !enabled,
  });

  const available = enabled && data?.virtualLabNameAvailable === true;
  const taken = enabled && data?.virtualLabNameAvailable === false;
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
  const [view, setView] = useState<BootstrapView>({ runId: null, status: null, steps: [] });
  const [isResuming, setIsResuming] = useState(false);
  const [startBootstrap] = useMutation(WorkspaceSetupBootstrapDocument);
  const [resumeBootstrap] = useMutation(WorkspaceSetupResumeBootstrapDocument);

  const polling = !!view.runId && !(view.status && SETTLED.has(view.status));
  const {
    data: polled,
    startPolling,
    stopPolling,
  } = useQuery(
    WorkspaceSetupBootstrapRunDocument,
    // A run is read fresh each time and never cached: it has no id to key it by.
    { variables: { runId: view.runId ?? '' }, skip: !polling, fetchPolicy: 'no-cache' }
  );

  useEffect(() => {
    if (!polling) return;
    startPolling(POLL_MS);
    return () => stopPolling();
  }, [polling, startPolling, stopPolling]);

  useEffect(() => {
    const run = getFragmentData(BootstrapRunFieldsFragmentDoc, polled?.workspaceBootstrap);
    if (run) setView(toView(run));
  }, [polled]);

  const moved = useRef(false);
  useEffect(() => {
    if (view.status !== 'COMPLETED' || moved.current) return;
    const data = find(view.steps, { step: WorkspaceBootstrapStep.Project })?.data;
    if (!data?.virtualLabUuid || !data.projectUuid) return;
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
  }, [view, move]);

  const run = useCallback(async (send: () => Promise<Payload>, runId: string | null) => {
    try {
      const { bootstrap } = unwrapPayload(await send());
      const next = getFragmentData(BootstrapRunFieldsFragmentDoc, bootstrap);
      if (next) setView(toView(next));
    } catch (error) {
      setView(refusedView(error, runId));
    }
  }, []);

  const start = useCallback(
    (virtualLabName?: string) => {
      const input: BootstrapWorkspaceInput = accountPayload
        ? {
            profile: {
              firstName: accountPayload.first_name,
              lastName: accountPayload.last_name,
              email: accountPayload.email,
              country: accountPayload.country,
            },
            entity: accountPayload.entity,
            virtualLabName,
          }
        : {};
      return run(
        async () => (await startBootstrap({ variables: { input } })).data?.bootstrapWorkspace,
        null
      );
    },
    [accountPayload, run, startBootstrap]
  );

  // Start once on mount. The server returns the caller's live run when there is one, so a
  // second call (Strict Mode, a reload) never starts a second run.
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    start();
  }, [start]);

  const progress = Math.max(
    0,
    ...view.steps
      .filter(
        (s) =>
          s.status === WorkspaceBootstrapStepStatus.Completed ||
          s.status === WorkspaceBootstrapStepStatus.Passed
      )
      .map((s) => s.progress)
  );
  const retryStep = view.steps.find(
    (s) => s.status === WorkspaceBootstrapStepStatus.Retryable && s.errorCode === LAB_NAME_TAKEN
  )?.step;

  const handleRetryWithNewName = useCallback(
    async (newName: string) => {
      if (!accountPayload || !retryStep) return;
      const { runId } = view;

      setIsResuming(true);
      setView((prev) => ({
        ...prev,
        steps: prev.steps.map((s) =>
          s.step === retryStep
            ? {
                ...s,
                status: WorkspaceBootstrapStepStatus.InProgress,
                message: '',
                errorCode: null,
              }
            : s
        ),
      }));

      // A run that waits for a name is resumed; a name refused at the start starts a new run.
      await (runId
        ? run(
            async () =>
              (await resumeBootstrap({ variables: { input: { runId, virtualLabName: newName } } }))
                .data?.resumeWorkspaceBootstrap,
            runId
          )
        : start(newName));
      setIsResuming(false);
    },
    [accountPayload, retryStep, view, run, resumeBootstrap, start]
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
              const cs = find(view.steps, { step });
              const done =
                cs?.status === WorkspaceBootstrapStepStatus.Completed ||
                cs?.status === WorkspaceBootstrapStepStatus.Passed;
              const failed = cs?.status === WorkspaceBootstrapStepStatus.Error;
              const retryable = cs?.status === WorkspaceBootstrapStepStatus.Retryable;
              const inProgress = cs?.status === WorkspaceBootstrapStepStatus.InProgress;
              const isRetryTarget = retryStep === step;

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
