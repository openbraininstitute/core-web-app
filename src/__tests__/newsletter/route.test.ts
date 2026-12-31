// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '@/app/api/newsletter/route';

vi.mock('@sentry/nextjs', () => ({ captureException: vi.fn() }));

const mailchimp = vi.fn<typeof fetch>();

function subscribe(body: Record<string, unknown>) {
  return POST(
    new Request('http://localhost/api/newsletter', { method: 'POST', body: JSON.stringify(body) })
  );
}

function givenMember(status: string) {
  mailchimp.mockImplementation(async () => Response.json({ status }));
}

function givenNoMember() {
  mailchimp.mockImplementation(async (_url, init) =>
    init?.method === 'put'
      ? Response.json({ status: 'pending' })
      : Response.json({ title: 'Resource Not Found', status: 404 }, { status: 404 })
  );
}

function writes() {
  return mailchimp.mock.calls
    .filter(([, init]) => init?.method === 'put')
    .map(([, init]) => JSON.parse(String(init?.body)));
}

const form = { email: 'Ada@Example.org', name: 'Subscriber', tags: ['newsletter'] };

describe('POST /api/newsletter', () => {
  beforeEach(() => {
    mailchimp.mockReset();
    vi.stubGlobal('fetch', mailchimp);
  });

  it('adds a new address as pending, so its owner has to confirm by email', async () => {
    givenNoMember();

    const response = await subscribe(form);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ message: expect.any(String) });
    expect(writes()).toEqual([
      {
        email_address: 'Ada@Example.org',
        status_if_new: 'pending',
        merge_fields: { FNAME: 'Subscriber' },
        tags: ['website', 'test', 'newsletter'],
      },
    ]);
  });

  it.each(['subscribed', 'pending'])('keeps the status and the name of a %s member', async (s) => {
    givenMember(s);

    const response = await subscribe(form);

    expect(response.status).toBe(200);
    expect(writes()).toHaveLength(1);
    expect(writes()[0]).not.toHaveProperty('status');
    expect(writes()[0]).not.toHaveProperty('merge_fields');
  });

  it.each([
    'unsubscribed',
    'cleaned',
    'transactional',
    'archived',
  ])('asks a member who is %s to confirm again and keeps the name', async (status) => {
    givenMember(status);

    const response = await subscribe(form);

    expect(response.status).toBe(200);
    expect(writes()).toHaveLength(1);
    expect(writes()[0]).toHaveProperty('status', 'pending');
    expect(writes()[0]).not.toHaveProperty('merge_fields');
  });

  it('answers the same for a new address and for a subscribed one', async () => {
    givenNoMember();
    const added = await (await subscribe(form)).json();
    givenMember('subscribed');
    const known = await (await subscribe(form)).json();

    expect(known).toEqual(added);
  });

  it('refuses a tag the app does not send', async () => {
    givenNoMember();

    const response = await subscribe({ ...form, tags: ['newsletter', 'vip'] });

    expect(response.status).toBe(422);
    expect(mailchimp).not.toHaveBeenCalled();
  });

  it('writes nothing when the member cannot be read', async () => {
    mailchimp.mockImplementation(async () =>
      Response.json({ title: 'API Key Invalid', status: 401 }, { status: 401 })
    );

    const response = await subscribe(form);

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      message: 'Adding new email to newsletter audience failed',
      reason: 'API Key Invalid',
    });
    expect(writes()).toEqual([]);
  });

  it('reports a refusal from Mailchimp', async () => {
    mailchimp.mockImplementation(async (_url, init) =>
      init?.method === 'put'
        ? Response.json({ title: 'Forgotten Email Not Subscribed', status: 400 }, { status: 400 })
        : Response.json({ title: 'Resource Not Found', status: 404 }, { status: 404 })
    );

    const response = await subscribe(form);

    expect(response.status).toBe(400);
    expect((await response.json()).reason).toBe('Forgotten Email Not Subscribed');
  });
});
