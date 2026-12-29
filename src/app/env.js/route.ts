import { connection } from 'next/server';

import { getClientEnvInjectionConfig, RUNTIME_ENV_EVENT } from '@/config/client';

/** The deployment's client config as `window.__ENV__`, read per request: one image runs in every environment. */
export async function GET() {
  await connection();
  const config = JSON.stringify(getClientEnvInjectionConfig());
  return new Response(
    `window.__ENV__=${config};window.dispatchEvent(new Event('${RUNTIME_ENV_EVENT}'));`,
    { headers: { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' } }
  );
}
