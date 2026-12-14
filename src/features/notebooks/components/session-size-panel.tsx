import { ExclamationCircleFilled } from '@ant-design/icons';
import { RiExternalLinkLine, RiPlayFill, RiStopCircleLine } from '@remixicon/react';
import { useQuery } from '@tanstack/react-query';
import { Popconfirm } from 'antd';
import { formatDistance } from 'date-fns';
import { useEffect, useState } from 'react';
import { match, P } from 'ts-pattern';

import {
  isOpenableSession,
  kernelStatus,
  sessionsRefreshInterval,
  sessionTitle,
  shortFileName,
  sizeLabel,
} from '@/features/notebooks/helpers';
import {
  SessionPanelMode,
  type TSessionActivityQuery,
  type TSessionPanelMode,
  type TSessionPanelProps,
} from '@/features/notebooks/types';
import { useAntdToken } from '@/hooks/use-antd-token';
import {
  type NotebookProfile,
  NotebookSessionState,
  type TOpenableSession,
} from '@/services/notebooks';
import { cn } from '@/utils/css-class';

const SESSION_LABELS: Record<
  TSessionPanelMode,
  { heading: string; button: string; tooltip: string; newSession: string }
> = {
  [SessionPanelMode.Notebook]: {
    heading: 'Run this notebook in an existing session',
    button: 'Run here',
    tooltip: 'Open this notebook in this session',
    newSession: 'Or start a new session',
  },
  [SessionPanelMode.Hub]: {
    heading: 'Your running sessions',
    button: 'Open',
    tooltip: 'Open this session in JupyterHub',
    newSession: 'Start a new session',
  },
};

const PANEL_WIDTH_CLASS = 'w-80';
const STOP_CONFIRM_WIDTH_CLASS = 'w-72';

const CARD_CLASS =
  'text-primary-8 flex items-center justify-between gap-2 rounded-md border border-neutral-2 bg-white px-2.5 py-1.5';

const SIZE_BUTTON_CLASS = cn(
  CARD_CLASS,
  'text-left transition-colors hover:border-primary-3 hover:bg-primary-0 focus-visible:border-primary-3 focus-visible:bg-primary-0 disabled:pointer-events-none'
);

const TAG_CLASS = 'rounded px-1.5 py-0.5 text-[10.5px] font-medium';

const FALLBACK_PROFILE_LABEL = '2 CPU, 4 GB RAM';

/**
 * Credit multiplier per session size, shown next to the size letter. Mirrors
 * the per-instance_type weights the accounting service applies to billing
 * (see LONGRUN_INSTANCE_TYPE_WEIGHTS). Sizes absent here show no multiplier.
 */
const PROFILE_CREDIT_MULTIPLIER: Record<string, number> = {
  small: 1,
  medium: 2,
  large: 3,
  fullnode: 4,
};

/**
 * Split a profile description like "4 CPU, 16 GB RAM (dedicated node)" into its
 * size line and an optional parenthetical note, so the note can be shown as a
 * separate tag and each row stays on one line.
 */
function splitDescription(description: string | null): { size: string; note: string | null } {
  if (!description) return { size: '', note: null };
  const match = description.match(/^(.*?)\s*\(([^)]*)\)\s*$/);
  if (match) {
    const raw = match[2].trim();
    // Sentence-case for a consistent badge label regardless of backend casing.
    const note = raw ? raw.charAt(0).toUpperCase() + raw.slice(1) : null;
    return { size: match[1].trim(), note };
  }
  return { size: description.trim(), note: null };
}

/** Current time, refreshed so relative times such as "Started 5 minutes ago" keep moving. */
function useNow(intervalMs: number): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

function Message({ testId, text }: { testId: string; text: string }) {
  return (
    <p data-testid={testId} className="text-neutral-4 text-sm">
      {text}
    </p>
  );
}

function SessionActivitySummary({
  query,
  sessionNumber,
}: {
  query: TSessionActivityQuery;
  sessionNumber: number;
}) {
  const { data, isPending } = useQuery({
    ...query(sessionNumber),
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
  const now = useNow(30_000);

  const content = match({ data, isPending })
    .with({ isPending: true }, () => (
      <Message testId="notebook-stop-dialog-activity-loading" text="Checking what is open…" />
    ))
    .with({ data: { reachable: true, notebooks: [], terminals: [] } }, () => (
      <Message
        testId="notebook-stop-dialog-activity-empty"
        text="No notebooks or terminals are open."
      />
    ))
    .with({ data: { reachable: true } }, ({ data: { notebooks, terminals } }) => (
      <div data-testid="notebook-stop-dialog-activity" className="flex flex-col gap-1.5">
        {notebooks.length > 0 && (
          <ul className="flex flex-col gap-1.5">
            {notebooks.map((notebook) => {
              const status = kernelStatus(notebook, now);
              return (
                <li key={notebook.path} className="flex min-w-0 flex-col" title={notebook.path}>
                  <span className="text-primary-8 truncate text-sm font-medium">
                    {shortFileName(notebook.path)}
                  </span>
                  <span
                    className={cn(
                      'truncate text-xs',
                      status.warn ? 'text-warning' : 'text-neutral-4'
                    )}
                  >
                    {status.label}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        {terminals.length > 0 && (
          <p className="text-neutral-4 text-sm">
            {terminals.length} open {terminals.length === 1 ? 'terminal' : 'terminals'}
          </p>
        )}
      </div>
    ))
    .otherwise(() => (
      <Message
        testId="notebook-stop-dialog-activity-unavailable"
        text="Could not check what is open in this session."
      />
    ));

  return (
    <div aria-live="polite" className="flex w-full flex-col gap-2">
      <div className="border-neutral-2 bg-neutral-1 h-32 overflow-y-auto rounded-md border px-2.5 py-2">
        {content}
      </div>
      <p className="text-primary-8 text-sm">Unsaved work will be lost.</p>
    </div>
  );
}

const focusStopCancel = (sessionNumber: number) =>
  document
    .querySelector<HTMLButtonElement>(`[data-stop-cancel="${sessionNumber}"]`)
    ?.focus({ preventScroll: true });

function SessionRow({
  session,
  mode,
  profiles,
  stopping,
  now,
  activityQuery,
  onOpen,
  onStop,
}: {
  session: TOpenableSession;
  mode: TSessionPanelMode;
  profiles: NotebookProfile[];
  stopping: boolean;
  now: Date;
  activityQuery: TSessionActivityQuery;
  onOpen: (sessionNumber: number) => void;
  onStop: (sessionNumber: number) => void;
}) {
  const { colorWarning } = useAntdToken();
  const number = session.session_number;
  const starting = session.state === NotebookSessionState.Starting;
  const isStopping = stopping || session.state === NotebookSessionState.Stopping;
  const size = sizeLabel(session, profiles);
  const startedAgo = session.started_on
    ? formatDistance(new Date(session.started_on), now, { addSuffix: true })
    : null;
  const status = match({ isStopping, starting, startedAgo })
    .with({ isStopping: true }, () => 'Stopping…')
    .with({ starting: true }, () => 'Starting…')
    .with({ startedAgo: P.string }, ({ startedAgo: ago }) => `Started ${ago}`)
    .otherwise(() => 'Running');

  return (
    <div data-testid={`notebook-session-${number}`} className={CARD_CLASS}>
      <span className="flex min-w-0 flex-col">
        <span className="flex items-center gap-2 font-semibold">
          {sessionTitle(session)}
          {size ? (
            <span className={cn(TAG_CLASS, 'bg-primary-0 text-primary-6')}>{size}</span>
          ) : null}
        </span>
        <span className="text-neutral-4 truncate text-xs">{status}</span>
      </span>
      <span className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          title={SESSION_LABELS[mode].tooltip}
          data-testid={`notebook-session-open-${number}`}
          disabled={isStopping}
          onClick={() => onOpen(number)}
          className="bg-primary-8 hover:bg-primary-6 focus-visible:bg-primary-6 disabled:hover:bg-primary-8 flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-white transition-colors disabled:cursor-not-allowed disabled:opacity-50"
        >
          {SESSION_LABELS[mode].button}
          <RiExternalLinkLine className="size-3.5" />
        </button>
        <Popconfirm
          destroyOnHidden
          placement="bottomRight"
          arrow={{ pointAtCenter: true }}
          icon={null}
          classNames={{
            root: cn(
              STOP_CONFIRM_WIDTH_CLASS,
              '[&_.ant-popconfirm-message-text]:min-w-0 [&_.ant-popconfirm-message-text]:flex-1'
            ),
          }}
          disabled={starting || isStopping}
          title={
            <span className="flex items-center gap-1.5">
              <ExclamationCircleFilled style={{ color: colorWarning }} />
              <span>{`Stop “${sessionTitle(session)}”${size ? ` (${size})` : ''}?`}</span>
            </span>
          }
          description={<SessionActivitySummary query={activityQuery} sessionNumber={number} />}
          okText="Stop"
          cancelText="Cancel"
          okButtonProps={{ danger: true, 'data-testid': 'notebook-stop-dialog-confirm' }}
          cancelButtonProps={{
            'data-testid': 'notebook-stop-dialog-cancel',
            'data-stop-cancel': String(number),
          }}
          onOpenChange={(open) => {
            if (open) setTimeout(() => focusStopCancel(number));
          }}
          onConfirm={() => onStop(number)}
        >
          <button
            type="button"
            title={starting ? 'Wait until the session has started' : 'Stop this session'}
            data-testid={`notebook-session-stop-${number}`}
            disabled={starting || isStopping}
            className="border-neutral-3 text-neutral-4 hover:border-destructive hover:bg-destructive/10 hover:text-destructive focus-visible:border-destructive focus-visible:bg-destructive/10 focus-visible:text-destructive disabled:hover:border-neutral-3 disabled:hover:text-neutral-4 rounded-md border p-1 transition-colors disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
          >
            <RiStopCircleLine className="size-4" />
          </button>
        </Popconfirm>
      </span>
    </div>
  );
}

/**
 * Scrollable picker rendered in the run-button dropdown. Running sessions are listed
 * first, to open one; picking a size starts a new session. When the service lists no
 * profiles, a single hardcoded default is shown that runs with no explicit profile
 * (backend applies its own default).
 */
export function SessionSizePanel({
  profiles,
  defaultProfile,
  sessionPanel,
  onSelect,
  onClose,
}: {
  profiles: NotebookProfile[];
  defaultProfile: string | null;
  sessionPanel: TSessionPanelProps;
  onSelect: (profileName?: string) => void;
  onClose: () => void;
}) {
  const { data, isFetched } = useQuery({
    ...sessionPanel.sessionsQuery,
    refetchInterval: (query) => sessionsRefreshInterval(query.state.data?.sessions),
    staleTime: 0,
  });
  const sessions = (data?.sessions ?? []).filter(isOpenableSession);
  const maxSessions = data?.max_sessions ?? null;
  const limitReached = maxSessions !== null && sessions.length >= maxSessions;
  const checking = !isFetched;
  const loadFailed = isFetched && data === undefined;
  const sizesDisabled = limitReached || checking;
  const labels = SESSION_LABELS[sessionPanel.mode];
  const stoppingSessions = new Set(sessionPanel.stoppingSessions);
  const hasProfiles = profiles.length > 0;
  const now = useNow(30_000);

  const pickSize = (profileName?: string) => {
    onClose();
    onSelect(profileName);
  };

  return (
    <div
      className={cn(
        'border-neutral-2 bg-neutral-1 rounded-lg border p-2 shadow-xl',
        PANEL_WIDTH_CLASS
      )}
    >
      {checking && (
        <p data-testid="notebook-sessions-loading" className="text-neutral-4 mb-2 text-sm">
          Checking your running sessions…
        </p>
      )}
      {loadFailed && (
        <p data-testid="notebook-sessions-error" className="text-warning mb-2 text-sm">
          Could not load your sessions.
        </p>
      )}
      {sessions.length > 0 && (
        <div data-testid="notebook-running-sessions" className="mb-2">
          <p className="text-primary-8 mb-1.5 text-sm font-semibold">{labels.heading}</p>
          <div className="flex max-h-44 flex-col gap-1 overflow-y-auto pr-1">
            {sessions.map((session) => (
              <SessionRow
                key={session.session_number}
                session={session}
                mode={sessionPanel.mode}
                profiles={profiles}
                stopping={stoppingSessions.has(session.session_number)}
                now={now}
                activityQuery={sessionPanel.activityQuery}
                onOpen={(sessionNumber) => {
                  onClose();
                  sessionPanel.onOpenSession(sessionNumber);
                }}
                onStop={sessionPanel.onStopSession}
              />
            ))}
          </div>
        </div>
      )}
      <p className="text-primary-8 mb-1.5 text-sm font-semibold">
        {sessions.length > 0 ? labels.newSession : 'Choose session size'}
      </p>
      {limitReached && (
        <p
          data-testid="notebook-session-limit"
          className="text-warning mb-1.5 text-[13px] leading-snug"
        >
          You reached the limit of {maxSessions} concurrent sessions. Stop one to start a new one.
        </p>
      )}
      <div
        className={cn('flex max-h-56 flex-col gap-1 overflow-y-auto pr-1', {
          'cursor-not-allowed opacity-50': sizesDisabled,
        })}
      >
        {hasProfiles ? (
          profiles.map((profile) => {
            const isDefault = profile.name === defaultProfile;
            const title = profile.display_name ?? profile.name;
            const multiplier = PROFILE_CREDIT_MULTIPLIER[profile.name];
            // `description` is the authoritative size label; the structured
            // requests_* fields are k8s values that can differ from it.
            const { size, note } = splitDescription(profile.description);
            return (
              <button
                type="button"
                key={profile.name}
                data-testid={`notebook-profile-${profile.name}`}
                disabled={sizesDisabled}
                onClick={() => pickSize(profile.name)}
                className={SIZE_BUTTON_CLASS}
              >
                <span className="flex min-w-0 flex-col">
                  <span className="flex items-center gap-2 font-semibold">
                    {title}
                    {isDefault && (
                      <span className={cn(TAG_CLASS, 'bg-primary-0 text-primary-6')}>Default</span>
                    )}
                    {note && (
                      <span className={cn(TAG_CLASS, 'bg-green-main/10 text-green-main')}>
                        {note}
                      </span>
                    )}
                  </span>
                  {size && (
                    <span className="text-neutral-4 truncate text-xs whitespace-nowrap">
                      {size}
                    </span>
                  )}
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  {multiplier !== undefined && (
                    <span className="text-neutral-3 text-xs font-normal">{multiplier}×</span>
                  )}
                  <RiPlayFill className="text-neutral-4 size-4" />
                </span>
              </button>
            );
          })
        ) : (
          // No profiles from the service: run the backend default (no profile arg).
          <button
            type="button"
            data-testid="notebook-profile-default-fallback"
            disabled={sizesDisabled}
            onClick={() => pickSize(undefined)}
            className={SIZE_BUTTON_CLASS}
          >
            <span className="flex flex-col">
              <span className="flex items-center gap-2 font-semibold">
                {FALLBACK_PROFILE_LABEL}
                <span className={cn(TAG_CLASS, 'bg-primary-0 text-primary-6')}>Default</span>
              </span>
            </span>
            <RiPlayFill className="text-neutral-4 size-4 shrink-0" />
          </button>
        )}
      </div>
    </div>
  );
}
