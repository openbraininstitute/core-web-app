import { clientConfig } from '@/config/client';

import type { ClientConfig } from '@/config/schema';

/** The client config: `window.__ENV__` in the browser (see app/env.js), the environment on the server. */
export function useConfig(): ClientConfig {
  return clientConfig;
}
