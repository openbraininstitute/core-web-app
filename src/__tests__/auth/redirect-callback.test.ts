import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AUTH_PROXY_REDIRECT_TARGET_COOKIE } from '@/auth/constants';

const cookieJar = vi.hoisted(() => new Map<string, string>());
vi.mock('next/headers', () => ({
  cookies: async () => ({
    has: (name: string) => cookieJar.has(name),
    get: (name: string) => (cookieJar.has(name) ? { value: cookieJar.get(name) } : undefined),
  }),
}));

const SITE = 'https://www.openbraininstitute.org';
const PROXY = 'https://auth-proxy.preview.openbraininstitute.org';
const PREVIEW = 'https://my-branch.preview.openbraininstitute.org';
const PREVIEW_SYNC = `${PREVIEW}/app/virtual-lab/sync?redirectUrl=%2Fapp`;
const AFTER_SIGN_IN = `${PROXY}/api/auth/redirect-after-signin`;

async function redirect(url: string, baseUrl: string) {
  const { authOptions } = await import('@/auth');
  return authOptions.callbacks?.redirect?.({ url, baseUrl });
}

beforeEach(() => {
  vi.resetModules();
  vi.unstubAllEnvs();
  cookieJar.clear();
});

describe('where the user goes after signing in or out', () => {
  it.each([
    'https://example.com/app/virtual-lab/sync',
    'https://example.com/',
    '//example.com/app',
    '/\\example.com/app',
    `${SITE}.example.com/app`,
    'http://www.openbraininstitute.org/app',
    'https://',
  ])('goes to the home page instead of %s', async (url) => {
    expect(await redirect(url, SITE)).toBe(SITE);
  });

  it.each([
    SITE,
    `${SITE}/app/virtual-lab/sync?redirectUrl=%2Fapp%2Fnews`,
    '/',
    '/app/grading/launch?assignment_id=a&sig=b',
  ])('follows %s', async (url) => {
    expect(await redirect(url, SITE)).toBe(url);
  });
});

describe('where the user goes on preview deployments', () => {
  beforeEach(() => {
    vi.stubEnv('DEPLOYMENT_ENV', 'preview');
    vi.stubEnv('AUTH_PROXY_URL', PROXY);
  });

  it.each([
    `${PROXY}/app/virtual-lab/sync`,
    AFTER_SIGN_IN,
    PREVIEW,
    PREVIEW_SYNC,
  ])('goes from the proxy back to the preview that asked for the sign-in, with callback url %s', async (url) => {
    cookieJar.set(AUTH_PROXY_REDIRECT_TARGET_COOKIE, PREVIEW_SYNC);

    expect(await redirect(url, PROXY)).toBe(AFTER_SIGN_IN);

    const { GET } = await import('@/app/api/auth/redirect-after-signin/route');
    expect((await GET()).headers.get('location')).toBe(PREVIEW_SYNC);
  });

  it('stays on the proxy when no preview asked for the sign-in', async () => {
    expect(await redirect(`${PROXY}/app`, PROXY)).toBe(`${PROXY}/app`);
    expect(await redirect('https://example.com/app', PROXY)).toBe(PROXY);
  });

  it('keeps a sign-out from the proxy on the proxy', async () => {
    cookieJar.set(AUTH_PROXY_REDIRECT_TARGET_COOKIE, PREVIEW_SYNC);

    expect(await redirect('/', PROXY)).toBe('/');
  });

  it('follows only its own addresses on the preview itself', async () => {
    expect(await redirect(PREVIEW_SYNC, PREVIEW)).toBe(PREVIEW_SYNC);
    expect(await redirect('https://example.com/app', PREVIEW)).toBe(PREVIEW);
  });
});
