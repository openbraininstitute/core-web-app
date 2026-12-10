import { connection } from 'next/server';

import { getClientEnvInjectionConfig } from '@/config';

/**
 * The deployment's client config as `window.__ENV__`, read per request (one image runs in every
 * environment), so the root layout stays prerenderable. Loaded by a blocking script in its head.
 */
export async function GET() {
  await connection();
  return new Response(`window.__ENV__=${JSON.stringify(getClientEnvInjectionConfig())};`, {
    headers: { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
