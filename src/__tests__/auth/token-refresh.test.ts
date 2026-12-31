import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { authOptions } from '@/auth';

import type { Session } from 'next-auth';
import type { JWT } from 'next-auth/jwt';

type TPollCallbacks = {
  jwt: (params: { token: JWT }) => Promise<JWT>;
  session: (params: { session: object; token: JWT }) => Promise<Session>;
};

const callbacks = authOptions.callbacks as TPollCallbacks;

const MINUTE = 60 * 1000;
const REFRESH_ERROR = 'RefreshAccessTokenError';

const keycloak = vi.fn<() => Promise<Response>>();
const authManager = vi.fn<() => Promise<Response>>();

const renewed = async () =>
  Response.json({ access_token: 'new-access', refresh_token: 'new-refresh', expires_in: 3600 });
const refused = async () => Response.json({ error: 'invalid_grant' }, { status: 400 });

const temporaryFailures: [string, () => Promise<Response>][] = [
  ['the network is down', () => Promise.reject(new TypeError('fetch failed'))],
  [
    'the gateway answers 502',
    async () => new Response('<html>Bad Gateway</html>', { status: 502 }),
  ],
  ['keycloak answers 503', async () => Response.json({ error: 'unavailable' }, { status: 503 })],
  ['keycloak answers 429', async () => Response.json({ error: 'slow down' }, { status: 429 })],
  ['the answer is cut off', async () => new Response('{"access_tok', { status: 200 })],
];

function storedToken(minutesLeft: number, extra: Partial<JWT> = {}): JWT {
  return {
    accessToken: 'old-access',
    refreshToken: 'old-refresh',
    accessTokenExpires: Date.now() + minutesLeft * MINUTE,
    ...extra,
  };
}

async function pollSession(stored: JWT) {
  const token = await callbacks.jwt({ token: stored });
  return { token, session: await callbacks.session({ session: {}, token }) };
}

beforeEach(() => {
  keycloak.mockReset();
  authManager.mockReset().mockImplementation(async () => Response.json({}));
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'debug').mockImplementation(() => {});
  vi.stubGlobal('fetch', (url: string) =>
    url.endsWith('/protocol/openid-connect/token') ? keycloak() : authManager()
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('renewing the access token shortly before it expires', () => {
  it.each(temporaryFailures)('keeps the session and tries again when %s', async (_, failure) => {
    keycloak.mockImplementationOnce(failure);
    const first = await pollSession(storedToken(15));

    expect(first.session.accessToken).toBe('old-access');
    expect(first.session.error).toBeUndefined();

    keycloak.mockImplementationOnce(renewed);
    const second = await pollSession(first.token);

    expect(second.session.accessToken).toBe('new-access');
    expect(second.session.error).toBeUndefined();
  });

  it.each(
    temporaryFailures
  )('asks for a new log-in when the token has expired and %s', async (_, failure) => {
    keycloak.mockImplementationOnce(failure);

    expect((await pollSession(storedToken(-1))).session.error).toBe(REFRESH_ERROR);
  });

  it('asks for a new log-in when keycloak refuses the refresh token', async () => {
    keycloak.mockImplementationOnce(refused);
    const first = await pollSession(storedToken(15));

    expect(first.session.error).toBe(REFRESH_ERROR);

    keycloak.mockImplementationOnce(temporaryFailures[0][1]);

    expect((await pollSession(first.token)).session.error).toBe(REFRESH_ERROR);
  });

  it('clears an old error once the token is renewed, also when the auth manager is down', async () => {
    keycloak.mockImplementationOnce(renewed);
    authManager.mockRejectedValueOnce(new TypeError('fetch failed'));

    const { session } = await pollSession(storedToken(15, { error: REFRESH_ERROR }));

    expect(session.accessToken).toBe('new-access');
    expect(session.error).toBeUndefined();
  });
});
