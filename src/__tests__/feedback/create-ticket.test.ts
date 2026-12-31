// @vitest-environment node
import { inspect } from 'node:util';

import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '@/app/api/feedback/create-ticket/route';
import { log } from '@/utils/logger';

vi.mock('next-auth/jwt', () => ({ getToken: vi.fn(async () => ({ sub: 'user' })) }));
vi.mock('@/config/server', () => ({ serverConfig: { GITHUB_FEEDBACK_TOKEN: 'test-token' } }));
vi.mock('@/utils/logger', () => ({ log: vi.fn() }));

const REPO = '/repos/openbraininstitute/feedback';
const ISSUE_URL = 'https://github.com/openbraininstitute/feedback/issues/12';
const FILES_URL = 'https://github.com/openbraininstitute/feedback/blob/main';

type TCall = { at: number; host: string; route: string; body: Record<string, string> };

let calls: TCall[];
let replies: Record<string, () => Response>;
let savesInProgress: number;

async function saveFile(path: string) {
  if (savesInProgress > 0) return Response.json({ message: 'Conflict' }, { status: 409 });
  savesInProgress += 1;
  await new Promise((resolve) => setTimeout(resolve, 1));
  savesInProgress -= 1;
  return Response.json({ content: { html_url: `${FILES_URL}/${path}` } }, { status: 201 });
}

async function fakeFetch(input: string, init?: RequestInit) {
  const { host, pathname } = new URL(input);
  const route = `${init?.method} ${decodeURIComponent(pathname)}`;
  calls.push({
    at: Date.now(),
    host,
    route,
    body: init?.body ? JSON.parse(String(init.body)) : {},
  });

  if (replies[route]) return replies[route]();
  if (host === 'api.imgur.com') {
    return Response.json({ success: true, data: { link: 'https://i.imgur.com/public.png' } });
  }
  if (route.startsWith(`PUT ${REPO}/contents/`)) return saveFile(route.split('/contents/')[1]);
  return Response.json({ number: 12, node_id: 'node', html_url: ISSUE_URL });
}

function sendFeedback(screenshots: string[]) {
  return POST(
    new NextRequest('http://localhost/api/feedback/create-ticket', {
      method: 'POST',
      body: JSON.stringify({ title: '../../title', body: 'It is broken', screenshots }),
    })
  );
}

function callsTo(prefix: string) {
  return calls.filter(({ route }) => route.startsWith(prefix));
}

describe('POST /api/feedback/create-ticket', () => {
  beforeEach(() => {
    calls = [];
    replies = {};
    savesInProgress = 0;
    vi.mocked(log).mockClear();
    vi.stubGlobal('fetch', vi.fn(fakeFetch));
    vi.useFakeTimers().setTimerTickMode('nextTimerAsync');
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('saves the screenshots in the feedback repository and nowhere else', async () => {
    const response = await sendFeedback([
      'data:image/png;base64,UE5H',
      'data:image/jpeg;base64,SlBH',
      'data:image/gif;base64,R0lG',
    ]);

    expect(await response.json()).toEqual({ issueUrl: ISSUE_URL });
    expect(new Set(calls.map(({ host }) => host))).toEqual(new Set(['api.github.com']));
    expect(callsTo('PUT ').map(({ route, body }) => [route, body.content])).toEqual([
      [`PUT ${REPO}/contents/screenshots/12-1.png`, 'UE5H'],
      [`PUT ${REPO}/contents/screenshots/12-2.jpeg`, 'SlBH'],
      [`PUT ${REPO}/contents/screenshots/12-3.gif`, 'R0lG'],
    ]);
  });

  it('shows a saved screenshot in the issue, with a plain link', async () => {
    await sendFeedback(['data:image/png;base64,UE5H']);

    const [update] = callsTo(`PATCH ${REPO}/issues/12`);
    expect(update.body.body).toContain('It is broken');
    expect(update.body.body).toContain(
      `![Screenshot](${FILES_URL}/screenshots/12-1.png?raw=true)\n\n[Open screenshot](${FILES_URL}/screenshots/12-1.png)`
    );
  });

  it('keeps the ticket and the other screenshots when one cannot be saved', async () => {
    replies[`PUT ${REPO}/contents/screenshots/12-1.png`] = () =>
      Response.json({ message: 'Resource not accessible' }, { status: 403 });

    const response = await sendFeedback([
      'data:image/png;base64,UFJJVkFURQ==',
      'data:image/webp;base64,V0VCUA==',
    ]);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ issueUrl: ISSUE_URL });
    const [comment] = callsTo(`POST ${REPO}/issues/12/comments`);
    expect(comment.body.body).toContain('Screenshot 1 failed to upload');
    const [update] = callsTo(`PATCH ${REPO}/issues/12`);
    expect(update.body.body).toContain('screenshots/12-2.webp');
    expect(inspect(vi.mocked(log).mock.calls, { depth: 10 })).not.toContain('UFJJVkFURQ==');
  });

  it('saves a screenshot on the next try when another ticket is saving one', async () => {
    const save = `PUT ${REPO}/contents/screenshots/12-1.png`;
    replies[save] = () => {
      delete replies[save];
      return Response.json({ message: 'Conflict' }, { status: 409 });
    };

    const response = await sendFeedback(['data:image/png;base64,UE5H']);

    expect(await response.json()).toEqual({ issueUrl: ISSUE_URL });
    expect(callsTo('PUT ').map(({ route, body }) => [route, body.content])).toEqual([
      [save, 'UE5H'],
      [save, 'UE5H'],
    ]);
    expect(callsTo(`POST ${REPO}/issues/12/comments`)).toEqual([]);
    const [update] = callsTo(`PATCH ${REPO}/issues/12`);
    expect(update.body.body.match(/!\[Screenshot/g)).toHaveLength(1);
  });

  it('stops after three tries with a longer wait each time and keeps the ticket', async () => {
    replies[`PUT ${REPO}/contents/screenshots/12-1.png`] = () =>
      Response.json({ message: 'Conflict' }, { status: 409 });

    const response = await sendFeedback(['data:image/png;base64,UE5H']);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ issueUrl: ISSUE_URL });
    const saves = callsTo('PUT ');
    expect(saves).toHaveLength(3);
    const [first, second, third] = saves.map(({ at }) => at);
    expect(second).toBeGreaterThan(first);
    expect(third - second).toBeGreaterThan(second - first);
    const comments = callsTo(`POST ${REPO}/issues/12/comments`);
    expect(comments).toHaveLength(1);
    expect(comments[0].body.body).toContain('Screenshot 1 failed to upload');
    expect(callsTo(`PATCH ${REPO}/issues/12`)).toEqual([]);
  });

  it('does not try again when GitHub refuses the screenshot', async () => {
    replies[`PUT ${REPO}/contents/screenshots/12-1.png`] = () =>
      Response.json({ message: 'Resource not accessible' }, { status: 403 });

    const response = await sendFeedback(['data:image/png;base64,UE5H']);

    expect(await response.json()).toEqual({ issueUrl: ISSUE_URL });
    expect(callsTo('PUT ')).toHaveLength(1);
    expect(callsTo(`POST ${REPO}/issues/12/comments`)).toHaveLength(1);
  });

  it('does not send an image of another type and says so in the issue', async () => {
    const response = await sendFeedback(['data:image/svg+xml;base64,PHN2Zy8+']);

    expect(await response.json()).toEqual({ issueUrl: ISSUE_URL });
    expect(callsTo('PUT ')).toEqual([]);
    const [comment] = callsTo(`POST ${REPO}/issues/12/comments`);
    expect(comment.body.body).toContain('Unsupported image format');
  });

  it('answers an error with its message only and keeps the stack in the server log', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    replies[`POST ${REPO}/issues`] = () =>
      Response.json({ message: 'GitHub is down' }, { status: 503 });

    const response = await sendFeedback([]);

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: 'GitHub is down' });
    expect(inspect(consoleError.mock.calls)).toMatch(/GitHub is down[\s\S]*\bat /);
  });
});
