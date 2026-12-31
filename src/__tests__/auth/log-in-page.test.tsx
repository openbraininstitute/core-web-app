import { render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { signIn, query } = vi.hoisted(() => ({
  signIn: vi.fn(),
  query: { current: new URLSearchParams() },
}));
vi.mock('next-auth/react', () => ({
  signIn,
  useSession: () => ({ status: 'unauthenticated', data: null }),
}));
vi.mock('next/navigation', () => ({ useSearchParams: () => query.current }));

const SITE = 'https://www.openbraininstitute.org';
const SYNC = `${SITE}/app/virtual-lab/sync`;
const PROXY = 'https://auth-proxy.preview.openbraininstitute.org';
const PREVIEW = 'https://my-branch.preview.openbraininstitute.org';

async function openLogIn(origin: string, callbackUrl: string) {
  const location = { origin, href: `${origin}/app/log-in`, replace: vi.fn() };
  vi.stubGlobal('location', location);
  query.current = new URLSearchParams({ callbackUrl });
  const { default: Page } = await import('@/app/app/log-in/page');
  render(<Page />);
  return location;
}

beforeEach(() => {
  vi.resetModules();
  signIn.mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('the address the log-in page sends the user to after the sign-in', () => {
  it.each([
    'https://example.com/app/virtual-lab/sync',
    'https://example.com/app/virtual-lab/sync?redirectUrl=%2Fapp',
    '//example.com/app/virtual-lab/sync',
    '.example.com/../app/virtual-lab/sync',
    'https://example.com/other',
  ])('stays on the site for %s', async (callbackUrl) => {
    await openLogIn(SITE, callbackUrl);

    await waitFor(() => expect(signIn).toHaveBeenCalledWith('keycloak', { callbackUrl: SYNC }));
  });

  it.each([
    [`${SYNC}?redirectUrl=%2Fapp%2Fnews`, `${SYNC}?redirectUrl=%2Fapp%2Fnews`],
    ['/app/virtual-lab/sync?redirectUrl=%2Fapp', `${SYNC}?redirectUrl=%2Fapp`],
    [
      '/app/grading/launch?assignment_id=a&sig=b',
      `${SYNC}?redirectUrl=${encodeURIComponent('/app/grading/launch?assignment_id=a&sig=b')}`,
    ],
  ])('keeps the page the user asked for: %s', async (callbackUrl, expected) => {
    await openLogIn(SITE, callbackUrl);

    await waitFor(() => expect(signIn).toHaveBeenCalledWith('keycloak', { callbackUrl: expected }));
  });

  it.each([
    ['/app/news?page=2', `${PREVIEW}/app/virtual-lab/sync?redirectUrl=%2Fapp%2Fnews%3Fpage%3D2`],
    ['https://example.com/app/virtual-lab/sync', `${PREVIEW}/app/virtual-lab/sync`],
  ])('signs in through the proxy on a preview and leaves its own address: %s', async (callbackUrl, expected) => {
    vi.stubEnv('DEPLOYMENT_ENV', 'preview');
    vi.stubEnv('AUTH_PROXY_URL', PROXY);
    const setCookie = vi.spyOn(document, 'cookie', 'set').mockImplementation(() => {});

    const location = await openLogIn(PREVIEW, callbackUrl);

    await waitFor(() => expect(location.href).toBe(`${PROXY}/api/auth/signin/keycloak`));
    expect(signIn).not.toHaveBeenCalled();
    expect(setCookie.mock.calls[0][0]).toContain(
      `auth-proxy-redirect-target=${encodeURIComponent(expected)};`
    );
  });
});
