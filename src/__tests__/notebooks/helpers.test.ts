import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  kernelStatus,
  notebookErrorMessage,
  openHubTab,
  reusableSessionNumber,
  sessionsRefreshInterval,
  shortFileName,
} from '@/features/notebooks/helpers';

import type { TNotebookSession } from '@/services/notebooks';

const notebook = (
  session_number: number,
  state: TNotebookSession['state'] = 'running'
): TNotebookSession => ({
  session_number,
  kind: 'notebook',
  state,
  profile: null,
  started_on: null,
  url: 'u',
});

const sandbox = (state: TNotebookSession['state'] = 'running'): TNotebookSession => ({
  session_number: null,
  kind: 'sandbox',
  state,
  profile: 'sandbox',
  started_on: null,
  url: 'u',
});

describe('sessionsRefreshInterval', () => {
  it('refreshes slowly when every notebook session is running or there are none', () => {
    expect(sessionsRefreshInterval(undefined)).toBe(15_000);
    expect(sessionsRefreshInterval([notebook(0)])).toBe(15_000);
  });

  it.each(['starting', 'stopping'] as const)('refreshes quickly while a session is %s', (state) => {
    expect(sessionsRefreshInterval([notebook(0), notebook(1, state)])).toBe(3_000);
  });

  it('ignores sandboxes', () => {
    expect(sessionsRefreshInterval([notebook(0), sandbox('starting')])).toBe(15_000);
  });
});

describe('reusableSessionNumber', () => {
  it('reuses a running or starting session', () => {
    expect(reusableSessionNumber([notebook(1)])).toBe(1);
    expect(reusableSessionNumber([notebook(2, 'starting')])).toBe(2);
  });

  it('skips stopping sessions and sandboxes', () => {
    expect(reusableSessionNumber([sandbox(), notebook(0, 'stopping')])).toBeNull();
    expect(reusableSessionNumber([notebook(0, 'stopping'), notebook(1)])).toBe(1);
  });
});

describe('notebookErrorMessage', () => {
  const failure = (cause: unknown) => Error('x', { cause });

  it('prefers the hint', () => {
    expect(notebookErrorMessage(failure({ hint: 'Not enough credits', status: 461 }), 'f')).toBe(
      'Not enough credits'
    );
  });

  it('shows the detail of a client error', () => {
    expect(notebookErrorMessage(failure({ detail: 'No session 5', status: 404 }), 'f')).toBe(
      'No session 5'
    );
  });

  it('hides the detail of a server error', () => {
    expect(notebookErrorMessage(failure({ detail: 'Traceback …', status: 500 }), 'f')).toBe('f');
  });

  it('ignores a detail that is not text', () => {
    expect(
      notebookErrorMessage(failure({ detail: [{ loc: ['body'], msg: 'x' }], status: 422 }), 'f')
    ).toBe('f');
  });

  it('falls back for anything that is not an Error', () => {
    expect(notebookErrorMessage(null, 'f')).toBe('f');
  });
});

describe('openHubTab', () => {
  afterEach(() => vi.restoreAllMocks());

  it('opens https URLs and cuts the new tab off from this one', () => {
    const tab = { opener: window } as unknown as Window;
    vi.spyOn(window, 'open').mockReturnValue(tab);
    expect(openHubTab('https://hub/user/x')).toBe('opened');
    expect(window.open).toHaveBeenCalledWith('https://hub/user/x', '_blank');
    expect(tab.opener).toBeNull();
  });

  it('tells when the browser blocked the tab', () => {
    vi.spyOn(window, 'open').mockReturnValue(null);
    expect(openHubTab('https://hub/user/x')).toBe('blocked');
  });

  it.each(['http://hub/user/x', 'javascript:alert(1)', 'not a url'])('refuses %s', (url) => {
    vi.spyOn(window, 'open');
    expect(openHubTab(url)).toBe('invalid');
    expect(window.open).not.toHaveBeenCalled();
  });
});

describe('shortFileName', () => {
  it('keeps short names and drops the folder', () => {
    expect(shortFileName('work/analysis.ipynb')).toBe('analysis.ipynb');
  });

  it('shortens long names in the middle and keeps the extension', () => {
    const short = shortFileName(
      'bbp_simulation_campaign_analysis_-_whisker_deflection_responses.ipynb'
    );
    expect(short).toHaveLength(32);
    expect(short.startsWith('bbp_simulation_')).toBe(true);
    expect(short.endsWith('responses.ipynb')).toBe(true);
  });
});

describe('kernelStatus', () => {
  const now = new Date('2026-11-26T12:00:00Z');
  const entry = (execution_state: string | null, last_activity: string | null) => ({
    path: 'a.ipynb',
    type: 'notebook',
    kernel_name: 'python3',
    execution_state,
    last_activity,
  });

  it('labels busy, starting and idle kernels', () => {
    expect(kernelStatus(entry('busy', null), now)).toEqual({ label: 'Running', warn: true });
    expect(kernelStatus(entry('starting', null), now)).toEqual({ label: 'Starting', warn: true });
    expect(kernelStatus(entry('idle', '2026-11-26T11:48:00Z'), now)).toEqual({
      label: 'Idle, last active 12 minutes ago',
      warn: false,
    });
    expect(kernelStatus(entry('idle', null), now)).toEqual({ label: 'Idle', warn: false });
  });

  it.each(['restarting', 'dead', 'unknown', null])('does not call a %s kernel idle', (state) => {
    expect(kernelStatus(entry(state, '2026-11-26T11:48:00Z'), now)).toEqual({
      label: 'Unknown',
      warn: true,
    });
  });
});
