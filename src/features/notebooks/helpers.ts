import { formatDistance } from 'date-fns';
import { createElement } from 'react';
import { match, P } from 'ts-pattern';

import { EntityTypeDict } from '@/api/entitycore/types/entity-type';
import { HubTabOutcome, KernelState, type THubTabOutcome } from '@/features/notebooks/types';
import {
  type INotebookSessionActivity,
  type NotebookProfile,
  NotebookSessionKind,
  NotebookSessionState,
  type TNotebookEntityType,
  type TNotebookSession,
  type TOpenableSession,
} from '@/services/notebooks';

const SESSIONS_REFRESH_MS = 15_000;
const SESSIONS_TRANSITION_REFRESH_MS = 3_000;
const MAX_FILE_NAME_LENGTH = 32;

export const isOpenableSession = (session: TNotebookSession): session is TOpenableSession =>
  session.kind === NotebookSessionKind.Notebook;

/** Poll faster while one of the user's notebook sessions is starting or stopping. */
export function sessionsRefreshInterval(sessions: TNotebookSession[] | undefined): number {
  const settling = sessions?.some(
    (session) => isOpenableSession(session) && session.state !== NotebookSessionState.Running
  );
  return settling ? SESSIONS_TRANSITION_REFRESH_MS : SESSIONS_REFRESH_MS;
}

/** Number of a session to reuse instead of starting another one, if any. */
export function reusableSessionNumber(sessions: TNotebookSession[]): number | null {
  const reusable = sessions
    .filter(isOpenableSession)
    .find((session) => session.state !== NotebookSessionState.Stopping);
  return reusable?.session_number ?? null;
}

/** Message for a failed request. Server errors fall back to `fallback`, so internals stay hidden. */
export function notebookErrorMessage(error: unknown, fallback: string): string {
  const cause =
    error instanceof Error ? (error.cause as Record<string, unknown> | undefined) : null;
  return match(cause)
    .with({ hint: P.string }, ({ hint }) => hint)
    .with({ detail: P.string, status: P.number.lt(500) }, ({ detail }) => detail)
    .otherwise(() => fallback);
}

function isHttpsUrl(url: string): boolean {
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
}

/** Opens a JupyterHub URL from the notebook service in a new tab. Only https URLs are opened. */
export function openHubTab(url: string): THubTabOutcome {
  if (!isHttpsUrl(url)) return HubTabOutcome.Invalid;
  const tab = window.open(url, '_blank');
  if (!tab) return HubTabOutcome.Blocked;
  tab.opener = null;
  return HubTabOutcome.Opened;
}

export const hubLink = (url: string) =>
  createElement(
    'a',
    {
      href: url,
      target: '_blank',
      rel: 'noopener noreferrer',
      className: 'text-primary-8 underline',
    },
    'Open JupyterHub'
  );

export const sessionTitle = (session: TOpenableSession) => `Session ${session.session_number + 1}`;

export function sizeLabel(session: TNotebookSession, profiles: NotebookProfile[]): string | null {
  const profile = profiles.find((p) => p.name === session.profile);
  return profile?.display_name ?? session.profile;
}

/** File name of `path`, shortened in the middle so the end (and extension) stays visible. */
export function shortFileName(path: string, max = MAX_FILE_NAME_LENGTH): string {
  const name = path.split('/').pop() || path;
  if (name.length <= max) return name;
  const tail = Math.floor((max - 1) / 2);
  return `${name.slice(0, max - 1 - tail)}…${name.slice(-tail)}`;
}

export function kernelStatus(
  notebook: INotebookSessionActivity['notebooks'][number],
  now: Date
): { label: string; warn: boolean } {
  return match(notebook)
    .with({ execution_state: KernelState.Busy }, () => ({ label: 'Running', warn: true }))
    .with({ execution_state: KernelState.Starting }, () => ({ label: 'Starting', warn: true }))
    .with({ execution_state: KernelState.Idle, last_activity: P.string }, ({ last_activity }) => ({
      label: `Idle, last active ${formatDistance(new Date(last_activity), now, { addSuffix: true })}`,
      warn: false,
    }))
    .with({ execution_state: KernelState.Idle }, () => ({ label: 'Idle', warn: false }))
    .otherwise(() => ({ label: 'Unknown', warn: true }));
}

export const notebookEntityType = (isTemplate: boolean): TNotebookEntityType =>
  isTemplate ? EntityTypeDict.AnalysisNotebookTemplate : EntityTypeDict.AnalysisNotebookResult;
